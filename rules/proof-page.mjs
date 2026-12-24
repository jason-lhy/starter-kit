import { relative } from 'node:path'

const STYLE = `
:root { color-scheme: light dark; --line: light-dark(#e3e6ec, #333947); --quiet: light-dark(#5b6472, #a3abba);
  --good: light-dark(#166534, #86efac); --bad: light-dark(#b42318, #fda29b); }
* { box-sizing: border-box; }
body { margin: 0; padding: 32px; font: 16px/1.5 system-ui, sans-serif;
  background: light-dark(#ffffff, #141720); color: light-dark(#1b2130, #eceef3); }
main { max-width: 1200px; margin: 0 auto; }
h1, h2, h3, p, figure { margin: 0; }
h1 { font-size: 28px; }
h2 { font-size: 20px; margin-top: 40px; text-transform: capitalize; }
h3 { font-size: 16px; }
.quiet, figcaption { color: var(--quiet); font-size: 14px; }
article { margin-top: 16px; padding: 24px; border: 1px solid var(--line); border-radius: 12px; }
.proven { color: var(--good); font-size: 14px; font-weight: 600; }
.open { color: var(--bad); font-size: 14px; font-weight: 600; }
.person { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
video, img { display: block; width: 100%; border: 1px solid var(--line); border-radius: 8px; background: #ffffff; }
figcaption { margin-top: 4px; }
@media (max-width: 767px) { body { padding: 16px; } article { padding: 16px; } .person { grid-template-columns: 1fr; } }
`

function escape(text) {
  return text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`)
}

function drawPerson({ who, path }, video, folder) {
  const address = (file) => escape(relative(folder, file).split('/').map(encodeURIComponent).join('/'))
  const name = escape(who)
  const recording = video
    ? `<figure><video controls muted playsinline preload="metadata" src="${address(video.path)}"></video>
<figcaption>What ${name} does</figcaption></figure>`
    : ''
  return `<div class="person">${recording}
<figure><a href="${address(path)}"><img src="${address(path)}" alt="The last screen of ${name}"></a>
<figcaption>What ${name} sees at the end</figcaption></figure></div>`
}

function drawProof({ promise, isProven, pictures, videos }, folder) {
  const people = pictures.map((picture, index) => drawPerson(picture, videos[index], folder))
  return `<article><p class="${isProven ? 'proven' : 'open'}">${isProven ? 'Passed' : 'Not proven'}</p>
<h3>${escape(promise)}</h3>
${people.join('\n')}</article>`
}

export function drawProofPage({ app, features, folder, recordedAt }) {
  const sections = features.map(
    ({ name, proofs }) =>
      `<section><h2>${escape(name)}</h2>\n${proofs.map((proof) => drawProof(proof, folder)).join('\n')}</section>`,
  )
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>What ${escape(app.name)} does</title><style>${STYLE}</style></head>
<body><main><h1>What ${escape(app.name)} does</h1>
<p class="quiet">Recorded by the computer on ${recordedAt.toLocaleString('en-GB')}, with made-up people and an empty app. Each promise comes from a plan in docs/plans.</p>
${sections.join('\n')}
</main></body></html>
`
}
