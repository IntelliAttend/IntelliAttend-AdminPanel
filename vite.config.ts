import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // QE-020: default to the LOCAL backend, never production. Point
  // VITE_PROXY_TARGET at staging (api-stage) explicitly when needed.
  const PROXY_TARGET = env.VITE_PROXY_TARGET || 'http://localhost:8000'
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
    test: {
      exclude: ['tests/ui/**', '**/node_modules/**', '**/dist/**'],
    },
  }
})
