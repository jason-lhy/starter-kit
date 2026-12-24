import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { watch } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const port = Number(process.env.APP_DEV_PORT ?? 5173)
const env = {
  ...process.env,
  APP_DEV_PORT: String(port),
  APP_ADDRESS: `127.0.0.1:${port + 1}`,
  APP_BASE_URL: `http://127.0.0.1:${port}`,
  APP_DATA_DIR: process.env.APP_DATA_DIR ?? 'data',
  APP_LOCAL_SIGN_IN: 'true',
}
const options = { cwd: root, env, stdio: 'inherit' }
const PAUSE_AFTER_A_CHANGE = 200

function buildServer() {
  return spawnSync('go', ['build', '-o', 'bin/app', './cmd/app'], options).status === 0
}

function startServer() {
  return spawn('bin/app', ['serve'], options)
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  await once(child, 'exit')
}

if (!buildServer()) process.exit(1)
if (spawnSync('bin/app', ['invite-admin', 'owner@example.com'], options).status !== 0) process.exit(1)
let server = startServer()
const web = spawn('npm', ['--prefix', 'web', 'run', '--silent', 'dev'], options)
console.log(`\nOpen http://127.0.0.1:${port} and sign in as owner@example.com. Stop with Ctrl+C.\n`)

let timer
for (const folder of ['cmd', 'internal']) {
  watch(resolve(root, folder), { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(restart, PAUSE_AFTER_A_CHANGE)
  })
}

async function restart() {
  if (!buildServer()) return
  await stop(server)
  server = startServer()
}

async function stopAll() {
  await Promise.all([stop(server), stop(web)])
  process.exit()
}
process.on('SIGINT', stopAll)
process.on('SIGTERM', stopAll)
web.on('exit', stopAll)
