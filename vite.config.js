import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import connectorMiddleware from './server/connector/vite.js'
import exportMiddleware from './server/exportMiddleware.js'

export default defineConfig(({ command, mode }) => {
  if (command === 'serve') {
    const env = loadEnv(mode, process.cwd(), ['SUPABASE_', 'VITE_SUPABASE_URL'])
    process.env.SUPABASE_URL ||= env.SUPABASE_URL || env.VITE_SUPABASE_URL || ''
    process.env.SUPABASE_SECRET_KEY ||= env.SUPABASE_SECRET_KEY || ''
  }
  return { plugins: [react(), exportMiddleware(), connectorMiddleware()] }
})
