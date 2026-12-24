import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { git } from '../rules/project.mjs'
import { deriveBrand } from '../web/build/brand.ts'

const root = resolve(import.meta.dirname, '..')
const file = join(root, 'app.config.json')
const config = JSON.parse(readFileSync(file, 'utf8'))

async function askForConfig() {
  if (!process.stdin.isTTY) return { name: process.env.NAME, colour: process.env.COLOUR }
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const name = await terminal.question(`Name of the app [${config.name}]: `)
  const colour = await terminal.question(`Main colour, like #4f46e5 [${config.colour}]: `)
  terminal.close()
  return { name, colour }
}

const answer = await askForConfig()
const chosen = {
  name: answer.name?.trim() || config.name,
  colour: answer.colour?.trim() || config.colour,
}
try {
  deriveBrand(chosen.colour)
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
writeFileSync(file, `${JSON.stringify(chosen, null, 2)}\n`)
writeFileSync(join(root, 'rules/corrections.json'), `{ "readUpTo": "${git(root, 'rev-parse', 'HEAD').trim()}" }\n`)
console.log(`The app is called ${chosen.name}. Take new pictures of the look with: make pictures`)
