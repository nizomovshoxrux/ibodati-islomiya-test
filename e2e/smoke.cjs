// To‘liq tizim smoke testi (brauzer → veb → API → PostgreSQL).
// Ishga tushirish: API va veb ishlab turgan bo‘lsin, keyin
//   BASE_URL=http://localhost:4173/ node e2e/smoke.cjs
// Ixtiyoriy: SHOTS=/papka — skrinshotlar.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const BASE = (process.env.BASE_URL || 'http://localhost:4173/').replace(/\/?$/, '/')
const SHOTS = process.env.SHOTS
const specs = fs.readFileSync(path.join(__dirname, '..', 'app', 'specs.txt'), 'utf8')

function solution(id) {
  const block = specs.split(/^=== /m).find(b => b.startsWith(id + '\n'))
  assert.ok(block, `spec topilmadi: ${id}`)
  return block.split('--- solution\n')[1].replace(/\n+$/, '')
}
const step = (msg) => console.log('✓', msg)
const shot = async (p, name) => {
  if (!SHOTS) return
  await p.waitForTimeout(500) // sahifa almashish animatsiyasi tugasin
  await p.screenshot({ path: path.join(SHOTS, name + '.png') })
}

const EX = 't2:13.4'
const EX_HASH = '#mashqlar-t2-13-4'
const email = `smoke-${Date.now()}@example.uz`
const PASS = 'qovun anor uzum shaftoli'

;(async () => {
  const browser = await chromium.launch()
  const errors = []
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...opts })
    const p = await ctx.newPage()
    p.on('pageerror', e => errors.push('pageerror: ' + e.message))
    p.on('console', m => {
      // 401 (mehmon /auth/refresh) va kutilgan tarmoq xatolari — normal holat
      if (m.type() === 'error' && !/401|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300))
    })
    return p
  }
  const xp = p => p.textContent('.top-xp b').then(Number)
  try {
    // 1-qurilma: mehmon sifatida mashq yechadi
    const A = await open()
    await A.goto(BASE + EX_HASH)
    await A.waitForSelector('.exv-d .ed-ta', { timeout: 30000 })
    await A.fill('.exv-d .ed-ta', solution(EX))
    await A.click('.exv-d .wk-tools .btn-pri')
    await A.waitForFunction(() => Number(document.querySelector('.top-xp b').textContent) > 0, null, { timeout: 30000 })
    const guestXp = await xp(A)
    assert.ok(guestXp > 0)
    step(`mehmon mashqni yechdi (XP ${guestXp})`)

    // ro‘yxatdan o‘tish — mehmon progressi hisobga o‘tadi
    await A.click('.top-acc.out')
    await A.waitForSelector('.acc')
    await A.click('.acc-seg button:nth-child(2)')
    await A.fill('#acc-name', 'Smoke Test')
    await A.fill('#acc-email', email)
    await A.fill('#acc-password', PASS)
    await A.click('.acc-f button[type=submit]')
    await A.waitForSelector('.top-acc .av', { timeout: 15000 })
    await A.waitForSelector('.top-acc .dot.s-ok', { timeout: 15000 })
    step('ro‘yxatdan o‘tdi, progress sinxronlandi')

    // qoralama serverga (o‘zgarishdan 1.5 s keyin)
    await A.fill('.exv-d .ed-ta', solution(EX) + '\n// 1-qurilmadan')
    await A.waitForTimeout(2500)

    // 2-qurilma: boshqa brauzer konteksti, kirish
    const B = await open()
    await B.goto(BASE)
    await B.waitForSelector('.top-acc.out', { timeout: 30000 })
    assert.equal(await xp(B), 0)
    await B.click('.top-acc.out')
    await B.fill('#acc-email', email)
    await B.fill('#acc-password', PASS)
    await B.click('.acc-f button[type=submit]')
    await B.waitForSelector('.top-acc .dot.s-ok', { timeout: 15000 })
    await B.waitForFunction(x => Number(document.querySelector('.top-xp b').textContent) === x, guestXp, { timeout: 10000 })
    step('2-qurilmada kirdi — XP keldi')

    await B.goto(BASE + EX_HASH)
    await B.waitForSelector('.exv-d .ed-ta')
    await B.waitForFunction(() => document.querySelector('.exv-d .ed-ta').value.includes('1-qurilmadan'), null, { timeout: 10000 })
    step('qoralama 2-qurilmaga keldi')

    await B.goto(BASE + '#reyting')
    await B.waitForSelector('.lb-list', { timeout: 10000 })
    assert.match(await B.textContent('.lb-card'), /Smoke Test/)
    await shot(B, 'leaderboard')
    step('reytingda ko‘rinadi')

    await B.reload()
    await B.waitForSelector('.top-acc .av', { timeout: 15000 })
    step('sahifa yangilanganda sessiya saqlanadi (refresh cookie)')

    await B.click('.top-acc')
    await B.waitForSelector('.acc-sync')
    await B.click('.acc-out .btn:not(.btn-ghost)')
    await B.waitForSelector('.top-acc.out', { timeout: 10000 })
    assert.equal(await xp(B), 0)
    const drafts = await B.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('fq-draft')).length)
    assert.equal(drafts, 0)
    step('chiqqach lokal progress va qoralamalar tozalandi')

    // mobil: gorizontal siljish yo‘q
    const M = await open({ viewport: { width: 390, height: 844 } })
    await M.goto(BASE + '#reyting')
    await M.waitForSelector('.lb-card')
    assert.equal(await M.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    step('mobil ko‘rinishda toshib chiqish yo‘q')

    assert.deepEqual(errors, [], 'brauzer xatolari:\n' + errors.join('\n'))
    step('brauzer konsolida xato yo‘q')
    console.log('\nSMOKE OK')
  } finally {
    await browser.close()
  }
})().catch(e => {
  console.error('\nSMOKE FAIL:', e.message)
  process.exit(1)
})
