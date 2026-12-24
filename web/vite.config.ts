import stylex from '@stylexjs/unplugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { appConfig } from './build/appConfig.ts'

const PORT = Number(process.env.APP_DEV_PORT ?? 5173)
const SERVER = `http://127.0.0.1:${PORT + 1}`

export default defineConfig(({ mode }) => ({
  plugins: [appConfig(), stylex.vite({ useCSSLayers: { before: ['base'] }, dev: mode === 'development' }), react()],
  css: { transformer: 'lightningcss' },
  build: { assetsInlineLimit: 0 },
  server: {
    host: '127.0.0.1',
    port: PORT,
    strictPort: true,
    proxy: { '/api': SERVER, '/auth': SERVER },
  },
}))
