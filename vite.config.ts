import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const PROXY_TARGET = env.VITE_PROXY_TARGET || 'http://localhost:8001'
  const isLocal = PROXY_TARGET.startsWith('http://')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@features': path.resolve(__dirname, './src/features'),
        '@pages': path.resolve(__dirname, './src/pages'),
        '@shared': path.resolve(__dirname, './src/shared'),
        '@assets': path.resolve(__dirname, './src/assets'),
        '@config': path.resolve(__dirname, './src/config'),
        '@store': path.resolve(__dirname, './src/store'),
        '@hooks': path.resolve(__dirname, './src/hooks'),
      },
    },
    server: {
      host: '0.0.0.0',
      allowedHosts: true,
      proxy: {
        '/api': {
          target: PROXY_TARGET,
          changeOrigin: true,
          secure: !isLocal,
        },
        '/ws': {
          target: PROXY_TARGET.replace(/^http/, 'ws'),
          ws: true,
          secure: !isLocal,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/') ||
              id.includes('/react-router') ||
              id.includes('/@tanstack/') ||
              id.includes('/zustand/') ||
              id.includes('/axios/') ||
              id.includes('/@firebase/')
            ) return 'react-vendor'
            if (id.includes('/@tiptap/') || id.includes('/prosemirror-') || id.includes('/katex/')) return 'tiptap'
            if (
              id.includes('/jspdf') ||
              id.includes('/exceljs') ||
              id.includes('/docx-preview') ||
              id.includes('/jszip')
            ) return 'pdf-export'
            if (id.includes('/recharts/')) return 'charts'
            if (id.includes('/@mui/') || id.includes('/@emotion/')) return 'mui'
          },
        },
      },
    },
  }
})
