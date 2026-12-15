import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

const mount = document.getElementById('root')
createRoot(mount).render(<StrictMode><App /></StrictMode>)
