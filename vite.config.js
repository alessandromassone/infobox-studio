import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import exportMiddleware from './server/exportMiddleware.js'

export default defineConfig({
  plugins: [react(), exportMiddleware()],
})
