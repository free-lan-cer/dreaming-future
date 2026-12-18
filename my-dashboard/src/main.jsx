import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

const starter = new URLSearchParams(window.location.search).get('demo') === 'starter'
const { default: App } = starter ? await import('./starter/App.jsx') : await import('./App.jsx')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
