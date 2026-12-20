import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './styles/base.css'
import './styles/overview.css'
import './styles/positions.css'
import './styles/dialogs.css'
import './styles/responsive.css'
import './styles/print.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)
