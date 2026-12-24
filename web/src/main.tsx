import '@fontsource-variable/plus-jakarta-sans'
import 'virtual:brand.css'
import './base.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { queryClient } from './api'
import { App } from './app/App'
import { Canvas } from './ds'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no element with the id "root"')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Canvas>
        <App />
      </Canvas>
    </QueryClientProvider>
  </StrictMode>,
)
