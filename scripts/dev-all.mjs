/**
 * Start the local IntelliAttend stack: FastAPI backend + Vite frontend.
 *
 * Run from IntelliAttend-AdminPanel:
 *   npm run dev:all
 */
import { spawn } from 'node:child_process'
import path from 'node:path'

const frontendDir = process.cwd()
const backendDir = path.resolve(frontendDir, '../IntelliAttend-Server/backend')
const uvicorn = path.resolve(backendDir, '../.venv/bin/uvicorn')

const children = []

function start(label, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' })
  child.on('exit', (code) => {
    if (code && code !== 0) console.error(`[${label}] exited with code ${code}`)
    stopAll(code ?? 0)
  })
  children.push(child)
  return child
}

function stopAll(exitCode = 0) {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  process.exit(exitCode)
}

process.on('SIGINT', () => stopAll(0))
process.on('SIGTERM', () => stopAll(0))

start('backend', uvicorn, ['main:app', '--host', '127.0.0.1', '--port', '8000'], backendDir)
start('frontend', 'npm', ['run', 'dev'], frontendDir)
