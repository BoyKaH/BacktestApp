// Captures d'écran du README (docs/screenshots), avec de fausses données.
// Aucune base réelle n'est contactée : les appels à Supabase sont simulés à partir de demo-data.mjs.
//
// 1. Construire le site pour un projet Supabase fictif :
//    VITE_SUPABASE_URL=https://demo.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=demo npm run build
// 2. Le servir :  npx vite preview --port 4173
// 3. Capturer (Playwright doit être installé) :  node scripts/screenshots/shoot.mjs [saisie tableau ...]
// Les images sortent en PNG 2x ; les réduire en 256 couleurs avant de les publier (≈ 4 fois plus légères).

import { chromium } from 'playwright'
import { fields, sessions, trades } from './demo-data.mjs'
const OUT = process.env.OUT ?? new URL('../../docs/screenshots', import.meta.url).pathname
const only = process.argv.slice(2)
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'demo@example.com', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const exp = Math.floor(Date.now() / 1000) + 86400 * 30
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp, aud: 'authenticated' })}.sig`
const authSession = { access_token: jwt, refresh_token: 'demo', expires_in: 86400 * 30, expires_at: exp, token_type: 'bearer', user }

const tables = { sessions, fields, trades }
function query(table, url) {
  let rows = [...tables[table]]
  for (const [k, v] of url.searchParams) {
    if (['select', 'order', 'offset', 'limit'].includes(k)) continue
    if (v.startsWith('eq.')) rows = rows.filter(r => String(r[k]) === v.slice(3))
    else if (v.startsWith('in.(')) { const set = v.slice(4, -1).split(',').map(s => s.replace(/"/g, '')); rows = rows.filter(r => set.includes(r[k])) }
  }
  const order = url.searchParams.get('order')
  if (order) {
    const keys = order.split(',').map(s => { const [c, dir] = s.split('.'); return [c, dir === 'desc' ? -1 : 1] })
    rows.sort((a, b) => { for (const [c, d] of keys) { const x = a[c] ?? '', y = b[c] ?? ''; if (x < y) return -d; if (x > y) return d } return 0 })
  }
  const off = +(url.searchParams.get('offset') ?? 0), lim = url.searchParams.get('limit')
  return lim ? rows.slice(off, off + +lim) : rows.slice(off)
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--lang=fr-FR'], env: { ...process.env, LANG: 'fr_FR.UTF-8', LC_ALL: 'fr_FR.UTF-8' } })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true })
await ctx.addInitScript(([s]) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.clear()
    localStorage.setItem('sb-demo-auth-token', s)
    sessionStorage.setItem('seeded', '1')
  }
}, [JSON.stringify(authSession)])
await ctx.route('https://demo.supabase.co/**', async route => {
  const req = route.request(), url = new URL(req.url())
  const m = url.pathname.match(/^\/rest\/v1\/(\w+)/)
  if (url.pathname.startsWith('/auth/v1/user')) return route.fulfill({ json: user })
  if (!m) return route.fulfill({ status: 200, json: {} })
  if (req.method() !== 'GET') { // écritures : on renvoie la ligne sans rien garder
    const body = req.postDataJSON?.() ?? {}
    const row = Array.isArray(body) ? body : { id: 'new', created_at: new Date().toISOString(), ...body }
    return route.fulfill({ json: (req.headers()['accept'] ?? '').includes('object') ? row : [row] })
  }
  const rows = query(m[1], url)
  const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
  return route.fulfill({ json: single ? rows[0] : rows, headers: { 'content-range': `0-${rows.length - 1}/*` } })
})
const page = await ctx.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
const BASE = 'http://localhost:4173/TradingBook/'
async function go(hash, mode, active) {
  await page.goto(BASE + '#/saisie')
  await page.evaluate(([mode, active]) => {
    localStorage.setItem('backtestapp.mode', mode)
    localStorage.setItem(mode === 'backtest' ? 'backtestapp.activeSession' : 'backtestapp.activeSession.journal', active)
  }, [mode, active])
  await page.goto(BASE + '#' + hash)
  await page.reload()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1200)
}
const shot = async (name, opts = {}) => { await page.screenshot({ path: `${OUT}/${name}.png`, ...opts }); console.log('shot', name) }
const want = n => !only.length || only.includes(n)
const fs = await import('node:fs'); fs.mkdirSync(OUT, { recursive: true })

const S = Object.fromEntries(sessions.map(s => [s.name, s.id]))
const tasks = {
  async saisie() {
    await go('/saisie', 'backtest', S['NQ 2025 · S2 avec SMT'])
    await page.getByRole('button', { name: 'Reprendre le contexte du trade précédent' }).click()
    await page.waitForTimeout(300)
    await page.locator('input[type=time]').first().fill('09:52')
    await page.getByRole('button', { name: 'Short', exact: true }).click()
    await page.locator('textarea').first().fill('H1 : https://www.tradingview.com/x/Demo1234/\nm1 : https://www.tradingview.com/x/Demo5678/')
    await page.getByPlaceholder('ex. 2').fill('2.5')
    await page.getByRole('button', { name: 'TP', exact: true }).click()
    await page.locator('input').filter({ hasNot: page.locator('xx') }).nth(0)
    await page.mouse.move(0, 0); await page.waitForTimeout(400)
    await shot('saisie')
  },
  async dashboard() { await go('/dashboard', 'backtest', S['NQ 2025 · S1']); await shot('dashboard-backtest', { fullPage: true }) },
  async analyse() { await go('/analyse', 'backtest', S['NQ 2025 · S1']); await shot('analyse', { fullPage: true }) },
  async journal() {
    await go('/dashboard', 'journal', S['Live · Novembre'])
    await page.getByRole('button', { name: 'Toutes', exact: true }).first().click(); await page.waitForTimeout(800)
    await shot('dashboard-journal')
  },
  async table() {
    await go('/saisie', 'backtest', S['NQ 2025 · S1'])
    await page.evaluate(() => { const t = document.querySelector('table'); window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 150) })
    await page.waitForTimeout(600)
    await shot('tableau')
  },
  async export() {
    await go('/sessions', 'backtest', S['NQ 2025 · S1'])
    await page.getByRole('button', { name: /export/i }).first().click(); await page.waitForTimeout(500)
    await shot('export')
  },
  async jsaisie() { await go('/saisie', 'journal', S['Live · Novembre']); await shot('saisie-journal') },
}
for (const [k, f] of Object.entries(tasks)) if (want(k)) await f()
await browser.close()
