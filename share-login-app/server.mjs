/**
 * Simple LAN-shareable login app — no npm dependencies.
 *
 * - Email/password signup + login
 * - Passwords hashed with Node's built-in scrypt (salted), never plain text
 * - Users stored in ./users.json (created on first run)
 * - Signed, HttpOnly session cookie
 * - Listens on 0.0.0.0 so friends on the same Wi-Fi can open it
 */
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const USERS_FILE = path.join(HERE, 'users.json')
const SECRET_FILE = path.join(HERE, 'session-secret.json')
const PORT = Number(process.env.PORT || 5174)
const COOKIE = 'share_session'
const SESSION_MAX_AGE = 60 * 60 * 8 // 8 hours

// ── local storage ──────────────────────────────────────────────────────────
function ensureStore() {
  if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]\n', { mode: 0o600 })
  if (!fs.existsSync(SECRET_FILE)) {
    fs.writeFileSync(SECRET_FILE, JSON.stringify({ secret: crypto.randomBytes(32).toString('hex') }) + '\n', { mode: 0o600 })
  }
}
ensureStore()

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return fallback }
}
function writeJson(file, value) {
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 })
  fs.renameSync(tmp, file)
}
function getSecret() {
  return readJson(SECRET_FILE, {}).secret || crypto.randomBytes(32).toString('hex')
}
const SECRET = getSecret()

// ── password + session helpers ─────────────────────────────────────────────
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') }
}
function verifyPassword(password, user) {
  const candidate = crypto.scryptSync(password, user.salt, 64)
  const stored = Buffer.from(user.hash, 'hex')
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored)
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url')
  return `${body}.${sig}`
}
function verify(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null
  const [body, sig] = token.split('.')
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url')
  const a = Buffer.from(sig || '')
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!payload.email || payload.exp < Date.now()) return null
    return payload
  } catch { return null }
}
function sessionFromRequest(req) {
  const raw = req.headers.cookie || ''
  const entry = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='))
  return entry ? verify(decodeURIComponent(entry.slice(COOKIE.length + 1))) : null
}

// ── HTTP helpers ───────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
function sendHtml(res, html, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(html)
}
function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers })
  res.end()
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 16 * 1024) { req.destroy(); reject(new Error('TOO_LARGE')) }
    })
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(data))))
    req.on('error', reject)
  })
}
function cookieHeader(token) {
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`
}

function page(title, content) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  body{font:16px system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f3f6f8;color:#17324d;margin:0;padding:2rem;display:grid;place-items:center;min-height:100vh}
  .card{background:#fff;border:1px solid #d9e2e8;border-radius:12px;padding:2rem;width:min(420px,100%);box-shadow:0 8px 24px rgba(20,50,80,.08)}
  h1{margin-top:0;font-size:1.5rem} label{display:block;margin:.9rem 0 .3rem;font-weight:600}
  input{width:100%;box-sizing:border-box;padding:.7rem .8rem;border:1px solid #b8c6d1;border-radius:8px;font-size:1rem}
  button{margin-top:1.2rem;width:100%;padding:.8rem;border:0;border-radius:8px;background:#0f766e;color:#fff;font-weight:700;font-size:1rem;cursor:pointer}
  .error{background:#fff1f0;border:1px solid #ffccc7;color:#a8071a;padding:.7rem .8rem;border-radius:8px;margin-bottom:1rem}
  a{color:#0f766e} .top{display:flex;justify-content:space-between;align-items:center;gap:1rem}
  .logout{width:auto;margin:0;padding:.5rem .9rem;background:#fff;color:#0f766e;border:1px solid #0f766e}
</style></head><body>${content}</body></html>`
}
function loginPage(error = '') {
  return page('Sign in', `<div class="card">
    <h1>Welcome back</h1>
    ${error ? `<div class="error">${esc(error)}</div>` : ''}
    <form method="post" action="/login">
      <label for="email">Email</label><input id="email" name="email" type="email" required autocomplete="username">
      <label for="password">Password</label><input id="password" name="password" type="password" required autocomplete="current-password">
      <button type="submit">Sign in</button>
    </form>
    <p>New here? <a href="/signup">Create an account</a></p>
  </div>`)
}
function signupPage(error = '') {
  return page('Create account', `<div class="card">
    <h1>Create account</h1>
    ${error ? `<div class="error">${esc(error)}</div>` : ''}
    <form method="post" action="/signup">
      <label for="email">Email</label><input id="email" name="email" type="email" required autocomplete="username">
      <label for="password">Password (min 6 chars)</label><input id="password" name="password" type="password" minlength="6" required autocomplete="new-password">
      <button type="submit">Sign up</button>
    </form>
    <p>Already have an account? <a href="/login">Sign in</a></p>
  </div>`)
}
function mainPage(email) {
  return page('My app', `<div class="card" style="width:min(620px,100%)">
    <div class="top"><h1>My app</h1>
      <form method="post" action="/logout"><button class="logout" type="submit">Logout</button></form>
    </div>
    <p>You are signed in as <strong>${esc(email)}</strong>.</p>
    <p>This is the protected main page. Only logged-in users can see it.</p>
    <ul><li>Dashboard placeholder</li><li>Reports placeholder</li><li>Settings placeholder</li></ul>
  </div>`)
}

// ── server ─────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const session = sessionFromRequest(req)

    if (url.pathname === '/login' && req.method === 'GET') return sendHtml(res, loginPage())
    if (url.pathname === '/signup' && req.method === 'GET') return sendHtml(res, signupPage())
    if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end() }

    if (url.pathname === '/login' && req.method === 'POST') {
      const form = await readBody(req)
      const email = (form.email || '').trim().toLowerCase()
      const users = readJson(USERS_FILE, [])
      const user = users.find((u) => u.email === email)
      if (!user || !verifyPassword(form.password || '', user)) {
        return sendHtml(res, loginPage('Wrong email or password.'), 401)
      }
      return redirect(res, '/', { 'Set-Cookie': cookieHeader(sign({ email, exp: Date.now() + SESSION_MAX_AGE * 1000 })) })
    }

    if (url.pathname === '/signup' && req.method === 'POST') {
      const form = await readBody(req)
      const email = (form.email || '').trim().toLowerCase()
      const password = form.password || ''
      if (!/^\S+@\S+\.\S+$/.test(email)) return sendHtml(res, signupPage('Enter a valid email address.'), 400)
      if (password.length < 6) return sendHtml(res, signupPage('Password must be at least 6 characters.'), 400)
      const users = readJson(USERS_FILE, [])
      if (users.some((u) => u.email === email)) return sendHtml(res, signupPage('That email is already registered.'), 409)
      const { salt, hash } = hashPassword(password)
      users.push({ email, salt, hash, createdAt: new Date().toISOString() })
      writeJson(USERS_FILE, users)
      return redirect(res, '/', { 'Set-Cookie': cookieHeader(sign({ email, exp: Date.now() + SESSION_MAX_AGE * 1000 })) })
    }

    if (url.pathname === '/logout' && req.method === 'POST') {
      return redirect(res, '/login', { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` })
    }

    if (url.pathname === '/' && !session) return redirect(res, '/login')
    if (url.pathname === '/' && session) return sendHtml(res, mainPage(session.email))

    sendHtml(res, page('Not found', '<div class="card"><h1>404</h1><p><a href="/">Home</a></p></div>'), 404)
  } catch (err) {
    sendHtml(res, page('Error', `<div class="card"><h1>Error</h1><div class="error">${esc(err.message || 'Unexpected error')}</div></div>`), 500)
  }
})

function lanAddresses() {
  const out = []
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const a of addresses || []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address)
    }
  }
  return out.sort((a, b) => (a.startsWith('192.168.') ? -1 : 0) - (b.startsWith('192.168.') ? -1 : 0))
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Local:            http://localhost:${PORT}`)
  for (const ip of lanAddresses()) {
    console.log(`Share this link with friends: http://${ip}:${PORT}`)
  }
  console.log('Users file:       ' + USERS_FILE)
  console.log('Press Ctrl+C to stop.')
})
