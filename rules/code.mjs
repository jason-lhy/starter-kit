import { createRequire } from 'node:module'

const ts = createRequire(new URL('../web/package.json', import.meta.url))('typescript')

export { ts }

export function parseCode(name, text) {
  const kind = name.endsWith('.tsx') ? ts.ScriptKind.TSX : /\.m?js$/.test(name) ? ts.ScriptKind.JS : ts.ScriptKind.TS
  return ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, kind)
}

export function visit(node, look) {
  look(node)
  ts.forEachChild(node, (child) => visit(child, look))
}

export function visitTokens(source, found) {
  const text = source.text
  const look = (node) => {
    if (node.kind !== ts.SyntaxKind.JsxText) {
      for (const range of ts.getLeadingCommentRanges(text, node.pos) ?? []) found(range)
      for (const range of ts.getTrailingCommentRanges(text, node.end) ?? []) {
        if (!isInsideMarkup(node)) found(range)
      }
    }
    node.getChildren(source).forEach(look)
  }
  look(source)
}

function isInsideMarkup(node) {
  return node.parent && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent) || isMarkupTag(node.parent))
}

function isMarkupTag(node) {
  return ts.isJsxOpeningElement(node) || ts.isJsxClosingElement(node) || ts.isJsxSelfClosingElement(node)
}
