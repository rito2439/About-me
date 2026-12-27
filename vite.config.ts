import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/Intro_Card_Maker/',
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5500,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 5500,
  },
})
