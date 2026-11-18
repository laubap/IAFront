import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// O navegador fala só com o Vite (127.0.0.1:5174); o Vite repassa /api para a IAApi.
// Assim o IAFront não depende do CORS da API e sobe junto do LiveMonitor (5173).
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const iaapiUrl = env.IAAPI_URL || 'http://localhost:5145'

  const servidor = {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: iaapiUrl, changeOrigin: true },
    },
  }

  return {
    plugins: [react()],
    server: servidor,
    preview: servidor,
  }
})
