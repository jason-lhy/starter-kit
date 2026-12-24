import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { deriveBrand } from './brand.ts'

interface AppConfig {
  name: string
  colour: string
}

const CONFIG_FILE = new URL('../../app.config.json', import.meta.url)
const BRAND_CSS = 'virtual:brand.css'

function readAppConfig(): AppConfig {
  const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as Partial<AppConfig>
  if (!config.name || !config.colour) {
    throw new Error('app.config.json needs "name" and "colour".')
  }
  return { name: config.name, colour: config.colour }
}

export function appConfig(): Plugin {
  const config = readAppConfig()
  const brand = deriveBrand(config.colour)
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${brand.fill}"/><circle cx="12" cy="16" r="5" fill="#fff"/><rect x="19" y="11" width="6" height="10" rx="3" fill="#fff" fill-opacity=".7"/></svg>`
  return {
    name: 'app-config',
    config: () => ({
      define: { __APP_NAME__: JSON.stringify(config.name) },
    }),
    resolveId: (id) => (id === BRAND_CSS ? `\0${BRAND_CSS}` : undefined),
    load: (id) =>
      id === `\0${BRAND_CSS}`
        ? `:root{--brand-text:light-dark(${brand.fill},${brand.textOnDark});--brand-fill:${brand.fill};--brand-fill-hover:${brand.fillHover};--brand-soft:light-dark(${brand.softOnLight},${brand.softOnDark});}`
        : undefined,
    transformIndexHtml: (html) => html.replace('%APP_NAME%', config.name.replaceAll('<', '&lt;')),
    configureServer(server) {
      server.middlewares.use('/icon.svg', (_request, response) => {
        response.setHeader('Content-Type', 'image/svg+xml')
        response.end(icon)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'icon.svg', source: icon })
    },
  }
}
