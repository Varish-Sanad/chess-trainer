import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative, because GitHub Pages serves the app from a folder (/chess-trainer/).
  base: './',
  // Lets a phone use the Mac's name (something.local) instead of an IP address that changes.
  preview: { port: 4173, strictPort: true, allowedHosts: ['.local'] },
})
