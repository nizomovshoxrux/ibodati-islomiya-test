/* Exercise checking on top of the sandbox runner. */
import { run } from './host.js'
import SPECS from './specs.json'

export { SPECS }
export const isRunnable = id => !!SPECS[id]

function base(spec, extra) {
  return {
    lang: spec.lang,
    libs: spec.libs,
    prelude: spec.prelude,
    globals: spec.globals,
    schema: spec.schema,
    db: spec.db === 'yes' || spec.db === true,
    ...extra,
  }
}

/** mode 'code': run user code + hidden tests */
export function runCode(spec, code, opts = {}) {
  const r = run(base(spec, {
    code,
    tests: opts.noTests ? undefined : spec.tests,
    container: opts.container,
    visible: opts.visible,
    keep: opts.keep,
    dark: opts.dark,
    onEvent: opts.onEvent,
  }))
  const done = r.done.then(res => {
    const tests = res.events.filter(e => e.type === 'test')
    const passed = tests.filter(t => t.ok).length
    return { ...res, tests, passed, total: tests.length, ok: tests.length > 0 && passed === tests.length }
  })
  return { done, dispose: r.dispose, get iframe() { return r.iframe } }
}

/** mode 'predict': run shown code, return console lines */
export function runPredict(spec, opts = {}) {
  if (spec.expected) {
    // Node-only ordering: compared with output recorded on Node.js 26
    const lines = spec.expected.trim().split('\n')
    lines.forEach(l => opts.onEvent && opts.onEvent({ type: 'log', level: 'log', parts: [{ k: 'str', s: l }] }))
    return Promise.resolve({ status: 'static', events: [], lines })
  }
  const r = run(base(spec, { code: spec.code, container: opts.container, dark: opts.dark, onEvent: opts.onEvent }))
  return r.done.then(res => ({
    ...res,
    lines: res.events.filter(e => e.type === 'log').map(e => e.parts.map(p => p.s).join(' ')),
  }))
}

export function normLine(s) {
  return String(s).trim().replace(/^['"`]|['"`]$/g, '').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ' ').toLowerCase()
}
export function comparePredict(userText, actual) {
  const mine = userText.split('\n').map(s => s.trim()).filter(Boolean)
  // allow a single-line answer like "D B E C A" or "2, 1, 5"
  let got = mine
  if (mine.length === 1 && actual.length > 1) {
    const parts = mine[0].split(/[\s,;→>-]+/).filter(Boolean)
    if (parts.length === actual.length) got = parts
  }
  const rows = actual.map((a, i) => ({ expected: a, got: got[i] ?? '', ok: normLine(got[i] ?? '') === normLine(a) }))
  const extra = got.length > actual.length ? got.slice(actual.length) : []
  return { rows, extra, ok: rows.every(r => r.ok) && !extra.length }
}

/** mode 'tests': user writes tests; run vs correct impl and each mutant */
export async function runTestsMode(spec, code, opts = {}) {
  const variants = [{ name: 'To‘g‘ri versiya', code: spec.impl, correct: true }, ...(spec.mutants || []).map(m => ({ ...m, correct: false }))]
  const results = []
  for (const v of variants) {
    opts.onVariant && opts.onVariant(v, results.length)
    const r = run({
      lang: spec.lang,
      libs: spec.libs,
      prelude: v.code,
      code,
      collectTests: true,
      container: opts.container,
      dark: opts.dark,
      onEvent: v.correct ? opts.onEvent : undefined,
    })
    const res = await r.done
    r.dispose()
    const tests = res.events.filter(e => e.type === 'test')
    const failed = tests.filter(t => !t.ok)
    const errors = res.events.filter(e => e.type === 'error')
    results.push({ ...v, tests, failed, errors, status: res.status })
    if (v.correct && (failed.length || !tests.length || errors.length)) break
  }
  const correct = results[0]
  const total = correct.tests.length
  const enough = total >= (spec.minTests || 1)
  const correctOk = total > 0 && !correct.failed.length && !correct.errors.length
  const mutants = results.slice(1).map(m => ({ name: m.name, caught: m.failed.length > 0 || m.errors.length > 0, failed: m.failed }))
  const allCaught = correctOk && mutants.length === (spec.mutants || []).length && mutants.every(m => m.caught)
  return { correct, total, enough, correctOk, mutants, ok: correctOk && enough && allCaught }
}
