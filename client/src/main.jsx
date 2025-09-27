import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// global styles are imported inside App via SCSS
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
