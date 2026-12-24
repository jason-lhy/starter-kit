import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { browserTestOf, featuresIn, promisesOf } from './plans.mjs'

export const PROOF_FOLDER = 'proof'

export function linkToProof(root) {
  const page = join(root, PROOF_FOLDER, 'index.html')
  return existsSync(page) ? pathToFileURL(page).href : null
}

function belongsTo(feature) {
  const one = feature.replace(/ies$/, 'y').replace(/s$/, '')
  return (name) =>
    name.includes(`/features/${feature}/`) || new RegExp(`(/|_)(${one}|${feature})(_\\w+)?\\.`).test(name)
}

export function featuresToProve(project, changed) {
  return featuresIn(project.files)
    .filter((feature) => !changed || changed.some(belongsTo(feature)))
    .map((feature) => ({ feature, test: browserTestOf(feature), promises: promisesOf(project, feature) }))
}

function resultsIn(suite) {
  const own = (suite.specs ?? []).map(({ title, ok, tests }) => ({
    title,
    file: suite.file,
    isKept: ok,
    recordings: tests.flatMap(({ results }) => results.at(-1)?.attachments ?? []),
  }))
  return [...own, ...(suite.suites ?? []).flatMap(resultsIn)]
}

export function proofOf({ test, promises }, report) {
  const results = report.suites.flatMap(resultsIn).filter(({ file }) => test.endsWith(`/${file}`))
  return promises.map((promise) => {
    const result = results.find(({ title }) => title === promise)
    const filesOf = (type) =>
      (result?.recordings ?? [])
        .filter(({ contentType, path }) => contentType === type && existsSync(path))
        .map(({ name, path }) => ({ who: name, path }))
    const pictures = filesOf('image/png')
    const videos = filesOf('video/webm')
    return { promise, isProven: Boolean(result?.isKept && pictures.length && videos.length), pictures, videos }
  })
}
