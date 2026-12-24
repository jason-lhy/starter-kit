import { posix } from 'node:path'
import { parseCode, ts, visit } from './code.mjs'

const LAYERS = {
  platform: [],
  api: ['platform'],
  ds: ['platform'],
  features: ['platform', 'api', 'ds'],
  app: ['platform', 'api', 'ds', 'features'],
}
const SHARED_BY_FEATURES = 'web/src/features/spaceFeature'
const LONGEST = { file: 500, component: 150, function: 60 }
const MOST_PARAMETERS = 3
const MOST_PATHS = 25

const REFUSED_NAMES = {
  useEffect: 'compute it while rendering, do it in the event, or use a ref callback',
  useLayoutEffect: 'compute it while rendering, do it in the event, or use a ref callback',
  dangerouslySetInnerHTML: 'text from people must never become HTML',
  innerHTML: 'text from people must never become HTML',
  outerHTML: 'text from people must never become HTML',
  insertAdjacentHTML: 'text from people must never become HTML',
  eval: 'text must never become code',
}
const REFUSED_OUTSIDE = [
  {
    name: 'fetch',
    home: /^web\/src\/api\/client\.ts$/,
    message: 'use useLoad or change from web/src/api',
  },
  {
    name: 'EventSource',
    home: /^$/,
    message: 'this app has no live connection. It loads again after each change',
  },
  {
    name: 'useQuery',
    home: /^web\/src\/api\//,
    message: 'use useLoad from web/src/api',
  },
  {
    name: 'localStorage',
    home: /^web\/src\/platform\//,
    message: 'use web/src/platform/storage.ts',
  },
  {
    name: 'sessionStorage',
    home: /^web\/src\/platform\//,
    message: 'use web/src/platform/storage.ts',
  },
  {
    name: 'document',
    home: /^web\/src\/(platform\/|ds\/|main\.tsx)/,
    message: 'use a component of web/src/ds',
  },
  {
    name: 'window',
    home: /^web\/src\/(platform|ds)\//,
    message: 'use web/src/platform',
  },
  {
    name: 'location',
    home: /^web\/src\/platform\//,
    message: 'use goTo or usePath from web/src/platform',
  },
  {
    name: 'console',
    home: /^$/,
    message: 'let the error through: Form, Menu and ActionButton show it to the person',
  },
]
const THEMED =
  /^(color|backgroundColor|border\w*Color|outlineColor|fill|stroke|font(Size|Weight|Family)|borderRadius|boxShadow|(transition|animation)(Duration|TimingFunction)|zIndex)$/
const PLAIN_VALUES = new Set(['transparent', 'inherit', 'currentColor', 'none'])
const EMPTY_WORDS = /^(ok|okay|submit|click here|yes|no|confirm|proceed)$/i

function layerOf(name) {
  return /^web\/src\/(\w+)\//.exec(name)?.[1]
}

function featureOf(name) {
  return /^web\/src\/features\/([^/.]+)\//.exec(name)?.[1]
}

function checkImport(name, target) {
  if (!target.startsWith('.')) return null
  const path = posix.normalize(posix.join(posix.dirname(name), target))
  const [from, to] = [layerOf(name), layerOf(`${path}/`)]
  if (!from || !to) return null
  if (from !== to && !LAYERS[from]?.includes(to))
    return `${from} cannot use ${to}. Only a higher layer uses a lower one`
  if (from !== to && to !== 'features' && path !== `web/src/${to}`)
    return `import from web/src/${to}, not from a file in it`
  const [ownFeature, otherFeature] = [featureOf(name), featureOf(`${path}/`)]
  if (path === SHARED_BY_FEATURES || !otherFeature || ownFeature === otherFeature) return null
  if (ownFeature) return `features do not use each other. Move what both need to web/src/api or web/src/ds`
  return path === `web/src/features/${otherFeature}` ? null : `import from the index of the feature ${otherFeature}`
}

function countPaths(body) {
  let paths = 1
  visit(body, (node) => {
    const isBranch =
      ts.isIfStatement(node) ||
      ts.isConditionalExpression(node) ||
      ts.isIterationStatement(node, false) ||
      ts.isCaseClause(node)
    const isShortcut = ts.isBinaryExpression(node) && ['&&', '||', '??'].includes(node.operatorToken.getText())
    if (isBranch || isShortcut) paths += 1
  })
  return paths
}

function checkFunction(node, lineAt) {
  const problems = []
  const name = node.name?.getText() ?? node.parent.name?.getText?.() ?? 'this function'
  const lines = lineAt(node.end) - lineAt(node.getStart()) + 1
  const limit = /^[A-Z]/.test(name) ? LONGEST.component : LONGEST.function
  if (lines > limit) problems.push(`${name} has ${lines} lines, at most ${limit}. Give a part of it a name of its own`)
  if (node.parameters.length > MOST_PARAMETERS) {
    problems.push(
      `${name} takes ${node.parameters.length} values, at most ${MOST_PARAMETERS}. Pass one object with names`,
    )
  }
  const paths = countPaths(node.body)
  if (paths > MOST_PATHS) problems.push(`${name} has ${paths} ways through it, at most ${MOST_PATHS}`)
  return problems
}

function isUsed(identifier) {
  const parent = identifier.parent
  if (ts.isPropertyAccessExpression(parent)) return parent.expression === identifier
  return !(ts.isPropertyAssignment(parent) && parent.name === identifier) && !ts.isPropertySignature(parent)
}

function checkName(name, node) {
  const text = node.getText()
  if (REFUSED_NAMES[text]) return `${text}: ${REFUSED_NAMES[text]}`
  const refused = REFUSED_OUTSIDE.find((entry) => entry.name === text && !entry.home.test(name))
  return refused && isUsed(node) ? `${text}: ${refused.message}` : null
}

function checkMarkup(name, node) {
  const tag = node.tagName.getText()
  if (tag === 'iframe') return 'the app shows no page of another site inside its own'
  const isPlainTag = /^[a-z]\w*$/.test(tag)
  if (isPlainTag && layerOf(name) !== 'ds' && name !== 'web/src/main.tsx') {
    return `<${tag}> belongs in web/src/ds. Pages are put together from its components: look at /gallery`
  }
  return null
}

function checkStyleValue(node) {
  if (!THEMED.test(node.name.getText())) return null
  let isOwn = false
  visit(node.initializer, (part) => {
    const isPropertyName = ts.isPropertyAssignment(part.parent) && part.parent.name === part
    const isOwnText = ts.isStringLiteralLike(part) && !PLAIN_VALUES.has(part.text) && !isPropertyName
    const isIndex = ts.isElementAccessExpression(part.parent)
    if ((isOwnText || ts.isNumericLiteral(part) || ts.isTemplateExpression(part)) && !isIndex) isOwn = true
  })
  return isOwn
    ? `${node.name.getText()}: take the value from theme.stylex.ts, so that the whole app changes at once`
    : null
}

function checkText(node) {
  return EMPTY_WORDS.test(node.text.trim())
    ? `"${node.text.trim()}" does not say what happens. Name the action, like "Delete note"`
    : null
}

function checkNode(name, node, lineAt) {
  const isThemeFile = name === 'web/src/ds/theme.stylex.ts'
  if (ts.isImportDeclaration(node)) return [importProblem(name, node)]
  if (ts.isIdentifier(node)) return [checkName(name, node)]
  if (node.kind === ts.SyntaxKind.AnyKeyword)
    return ['any: say what it is. Use unknown and check it if you cannot know']
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) return [checkMarkup(name, node)]
  if (ts.isJsxText(node)) return [checkText(node)]
  if (ts.isStringLiteral(node) && ts.isJsxAttribute(node.parent) && node.parent.name.getText() !== 'type')
    return [checkText(node)]
  if (ts.isPropertyAssignment(node) && layerOf(name) === 'ds' && !isThemeFile) return [checkStyleValue(node)]
  if (ts.isBinaryExpression(node) && isHiddenFailure(name, node)) {
    return [
      'show the list with LoadedContent. An empty list in place of a failed one tells people that nothing is there',
    ]
  }
  return ts.isFunctionLike(node) && node.body ? checkFunction(node, lineAt) : []
}

function isHiddenFailure(name, node) {
  const isEmptyList = ts.isArrayLiteralExpression(node.right) && node.right.elements.length === 0
  return featureOf(name) && isEmptyList && node.operatorToken.getText() === '??' && /\bdata$/.test(node.left.getText())
}

function importProblem(name, node) {
  const target = node.moduleSpecifier.text
  if (target.startsWith('@stylexjs') && layerOf(name) !== 'ds') {
    return 'styles belong in web/src/ds. A page arranges components and does not design'
  }
  return checkImport(name, target)
}

export function checkWebFile(name, text) {
  const source = parseCode(name, text)
  const lineAt = (position) => source.getLineAndCharacterOfPosition(position).line + 1
  const problems = []
  if (lineAt(source.end) > LONGEST.file)
    problems.push(`${name}:1: longer than ${LONGEST.file} lines. Split it by purpose`)
  visit(source, (node) => {
    for (const problem of checkNode(name, node, lineAt)) {
      if (problem) problems.push(`${name}:${lineAt(node.getStart())}: ${problem}`)
    }
  })
  return problems
}

function checkGallery({ files, read }) {
  const [index, gallery] = ['web/src/ds/index.ts', 'web/src/app/Gallery.tsx']
  if (!files.includes(index) || !files.includes(gallery)) return []
  const shown = read(gallery)
  const lists = [...read(index).matchAll(/export \{([^}]*)\}/g)].flatMap(([, names]) => names.split(','))
  const components = lists.map((entry) => entry.trim()).filter((entry) => /^[A-Z]\w+$/.test(entry))
  const frames = new Set(['Canvas', 'Frame', 'CentredCard'])
  return components
    .filter((component) => !frames.has(component) && !shown.includes(`<${component}`))
    .map((component) => `${gallery}:1: show ${component} here, so that the owner sees what the app is made of`)
}

export function checkWeb(project) {
  const sources = project.files.filter((name) => /^web\/src\/.*\.tsx?$/.test(name))
  return [...sources.flatMap((name) => checkWebFile(name, project.read(name))), ...checkGallery(project)]
}
