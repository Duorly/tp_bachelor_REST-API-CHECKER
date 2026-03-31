import { useState, useRef } from 'react'

// ─── Runner ───────────────────────────────────────────────────────────────────

async function request(baseUrl, method, path, body = null) {
  const start = Date.now()
  const options = { method, headers: { 'Content-Type': 'application/json' } }
  if (body !== null) options.body = JSON.stringify(body)
  try {
    const res = await fetch(`${baseUrl}${path}`, options)
    const text = await res.text()
    let json
    try { json = JSON.parse(text) } catch { json = text }
    return { status: res.status, body: json, time: Date.now() - start }
  } catch (err) {
    return { status: 0, body: err.message, time: Date.now() - start }
  }
}

// Chaque test retourne { ok, detail }
function check(res, { status, bodyChecks = [] }) {
  const issues = []
  if (res.status !== status) {
    issues.push(`Code HTTP : attendu ${status}, reçu ${res.status}`)
  }
  for (const fn of bodyChecks) {
    const msg = fn(res.body)
    if (msg) issues.push(msg)
  }
  return { ok: issues.length === 0, issues, res }
}

function hasFields(fields) {
  return (body) => {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return `Réponse non-objet : ${JSON.stringify(body)}`
    }
    const missing = fields.filter(f => !(f in body))
    if (missing.length) return `Champs manquants : ${missing.map(f => `"${f}"`).join(', ')}`
    return null
  }
}

function fieldEquals(field, value) {
  return (body) => {
    if (body?.[field] !== value) {
      return `"${field}" attendu ${JSON.stringify(value)}, reçu ${JSON.stringify(body?.[field])}`
    }
    return null
  }
}

function isArray() {
  return (body) => (!Array.isArray(body) ? 'Réponse devrait être un tableau JSON' : null)
}

function isPageOf(itemFields) {
  return (body) => {
    if (typeof body !== 'object' || Array.isArray(body) || body === null) {
      return 'Réponse devrait être un objet Page (pas un tableau)'
    }
    const missing = ['content', 'totalElements', 'totalPages', 'pageable'].filter(f => !(f in body))
    if (missing.length) return `Champs de pagination manquants : ${missing.join(', ')}`
    if (Array.isArray(body.content) && body.content.length > 0) {
      const op = body.content[0]
      const missingFields = itemFields.filter(f => !(f in op))
      if (missingFields.length) return `Champs manquants dans content[] : ${missingFields.join(', ')}`
    }
    return null
  }
}

function contentHasType(type) {
  return (body) => {
    if (!Array.isArray(body?.content)) return null
    const found = body.content.some(op => op.type === type)
    if (!found) return `Aucune opération de type "${type}" trouvée dans content[]`
    return null
  }
}

function noInfiniteLoop() {
  return (body) => {
    const str = JSON.stringify(body)
    if (str?.includes('"comptes"') && str?.includes('"operations"')) {
      return 'Possible boucle infinie JSON détectée (objet Compte sérialisé dans Operation)'
    }
    return null
  }
}

// ─── Build test suite ─────────────────────────────────────────────────────────

function buildSuite(baseUrl, ctx) {
  // ctx = mutable object shared between tests to pass IDs around
  return [
    // ── TP1 : Création ──────────────────────────────────────────────────────
    {
      group: 'TP1 — Création de compte',
      label: 'Créer compte A (valide) → 201',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes', { titulaire: 'Alpha Test', soldeInitial: 200.00 })
        const r = check(res, { status: 201, bodyChecks: [hasFields(['id', 'titulaire', 'solde']), fieldEquals('solde', 200)] })
        if (r.ok) ctx.idA = res.body.id
        return r
      },
    },
    {
      group: 'TP1 — Création de compte',
      label: 'Créer compte B (valide) → 201',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes', { titulaire: 'Beta Test', soldeInitial: 100.00 })
        const r = check(res, { status: 201, bodyChecks: [hasFields(['id', 'titulaire', 'solde']), fieldEquals('solde', 100)] })
        if (r.ok) ctx.idB = res.body.id
        return r
      },
    },
    {
      group: 'TP1 — Création de compte',
      label: 'Créer compte — titulaire vide → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes', { titulaire: '', soldeInitial: 50 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Création de compte',
      label: 'Créer compte — soldeInitial négatif → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes', { titulaire: 'Test', soldeInitial: -10 })
        return check(res, { status: 400 })
      },
    },

    // ── TP1 : Lecture ────────────────────────────────────────────────────────
    {
      group: 'TP1 — Lecture',
      label: 'Lister tous les comptes → 200 tableau',
      run: async () => {
        const res = await request(baseUrl, 'GET', '/api/comptes')
        return check(res, { status: 200, bodyChecks: [isArray()] })
      },
    },
    {
      group: 'TP1 — Lecture',
      label: 'Consulter compte A → 200',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}`)
        return check(res, { status: 200, bodyChecks: [hasFields(['id', 'titulaire', 'solde'])] })
      },
    },
    {
      group: 'TP1 — Lecture',
      label: 'Consulter compte inexistant (id=99999) → 404',
      run: async () => {
        const res = await request(baseUrl, 'GET', '/api/comptes/99999')
        return check(res, { status: 404 })
      },
    },

    // ── TP1 : Dépôt ─────────────────────────────────────────────────────────
    {
      group: 'TP1 — Dépôt',
      label: 'Dépôt 50€ sur compte A → 200, solde=250',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/depot`, { montant: 50 })
        return check(res, { status: 200, bodyChecks: [hasFields(['id', 'titulaire', 'solde']), fieldEquals('solde', 250)] })
      },
    },
    {
      group: 'TP1 — Dépôt',
      label: 'Dépôt montant = 0 → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/depot`, { montant: 0 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Dépôt',
      label: 'Dépôt montant négatif → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/depot`, { montant: -5 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Dépôt',
      label: 'Dépôt sur compte inexistant → 404',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/99999/depot', { montant: 10 })
        return check(res, { status: 404 })
      },
    },

    // ── TP1 : Retrait ────────────────────────────────────────────────────────
    {
      group: 'TP1 — Retrait',
      label: 'Retrait 30€ sur compte A → 200, solde=220',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/retrait`, { montant: 30 })
        return check(res, { status: 200, bodyChecks: [hasFields(['id', 'titulaire', 'solde']), fieldEquals('solde', 220)] })
      },
    },
    {
      group: 'TP1 — Retrait',
      label: 'Retrait fonds insuffisants → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/retrait`, { montant: 99999 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Retrait',
      label: 'Retrait montant = 0 → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/retrait`, { montant: 0 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Retrait',
      label: 'Retrait montant négatif → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', `/api/comptes/${ctx.idA}/retrait`, { montant: -10 })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Retrait',
      label: 'Retrait sur compte inexistant → 404',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/99999/retrait', { montant: 10 })
        return check(res, { status: 404 })
      },
    },

    // ── TP1 : Virement ───────────────────────────────────────────────────────
    {
      group: 'TP1 — Virement',
      label: 'Virement 20€ A→B → 200, message de confirmation',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: ctx.idA,
          compteDestinationId: ctx.idB,
          montant: 20,
        })
        return check(res, { status: 200, bodyChecks: [hasFields(['message'])] })
      },
    },
    {
      group: 'TP1 — Virement',
      label: 'Virement fonds insuffisants → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: ctx.idA,
          compteDestinationId: ctx.idB,
          montant: 99999,
        })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Virement',
      label: 'Virement source = destination → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: ctx.idA,
          compteDestinationId: ctx.idA,
          montant: 10,
        })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Virement',
      label: 'Virement montant = 0 → 400',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: ctx.idA,
          compteDestinationId: ctx.idB,
          montant: 0,
        })
        return check(res, { status: 400 })
      },
    },
    {
      group: 'TP1 — Virement',
      label: 'Virement source inexistante → 404',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: 99999,
          compteDestinationId: ctx.idB,
          montant: 10,
        })
        return check(res, { status: 404 })
      },
    },
    {
      group: 'TP1 — Virement',
      label: 'Virement destination inexistante → 404',
      run: async () => {
        const res = await request(baseUrl, 'POST', '/api/comptes/virement', {
          compteSourceId: ctx.idA,
          compteDestinationId: 99999,
          montant: 10,
        })
        return check(res, { status: 404 })
      },
    },

    // ── TP2 : Historique / Pagination ────────────────────────────────────────
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte A → 200, format Page valide',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}/operations?page=0&size=10`)
        return check(res, {
          status: 200,
          bodyChecks: [
            isPageOf(['id', 'dateOperation', 'type', 'montant']),
            noInfiniteLoop(),
          ],
        })
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte A — type DEPOT présent',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}/operations?page=0&size=50`)
        return check(res, { status: 200, bodyChecks: [contentHasType('DEPOT')] })
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte A — type RETRAIT présent',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}/operations?page=0&size=50`)
        return check(res, { status: 200, bodyChecks: [contentHasType('RETRAIT')] })
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte A — type VIREMENT_EMIS présent',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}/operations?page=0&size=50`)
        return check(res, { status: 200, bodyChecks: [contentHasType('VIREMENT_EMIS')] })
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte B — type VIREMENT_RECU présent',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idB}/operations?page=0&size=50`)
        return check(res, { status: 200, bodyChecks: [contentHasType('VIREMENT_RECU')] })
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Pagination — page=0&size=2 renvoie max 2 éléments',
      run: async () => {
        const res = await request(baseUrl, 'GET', `/api/comptes/${ctx.idA}/operations?page=0&size=2`)
        const r = check(res, { status: 200, bodyChecks: [isPageOf(['id', 'dateOperation', 'type', 'montant'])] })
        if (r.ok && Array.isArray(res.body?.content) && res.body.content.length > 2) {
          r.ok = false
          r.issues.push(`size=2 mais ${res.body.content.length} éléments retournés dans content[]`)
        }
        return r
      },
    },
    {
      group: 'TP2 — Historique',
      label: 'Opérations compte inexistant → 404',
      run: async () => {
        const res = await request(baseUrl, 'GET', '/api/comptes/99999/operations?page=0&size=10')
        return check(res, { status: 404 })
      },
    },
  ]
}

// ─── UI ───────────────────────────────────────────────────────────────────────

const STATUS = { idle: 'idle', running: 'running', done: 'done' }

export default function AutoTest({ baseUrl }) {
  const [status, setStatus] = useState(STATUS.idle)
  const [results, setResults] = useState([])
  const [currentIdx, setCurrentIdx] = useState(-1)
  const abortRef = useRef(false)

  const run = async () => {
    abortRef.current = false
    setStatus(STATUS.running)
    setResults([])
    setCurrentIdx(0)

    const ctx = {}
    const suite = buildSuite(baseUrl, ctx)
    const out = []

    for (let i = 0; i < suite.length; i++) {
      if (abortRef.current) break
      setCurrentIdx(i)
      const t = suite[i]
      let result
      try {
        result = await t.run()
      } catch (err) {
        result = { ok: false, issues: [`Exception : ${err.message}`], res: null }
      }
      out.push({ label: t.label, group: t.group, ...result })
      setResults([...out])
    }

    setStatus(STATUS.done)
    setCurrentIdx(-1)
  }

  const stop = () => { abortRef.current = true }
  const reset = () => { setStatus(STATUS.idle); setResults([]); setCurrentIdx(-1) }

  const passed = results.filter(r => r.ok).length
  const failed = results.filter(r => !r.ok).length
  const total  = results.length

  // Group results for display
  const groups = []
  for (const r of results) {
    let g = groups.find(g => g.name === r.group)
    if (!g) { g = { name: r.group, items: [] }; groups.push(g) }
    g.items.push(r)
  }

  return (
    <div className="card full autotest-card">
      <div className="autotest-header">
        <div>
          <h2>Tests end-to-end</h2>
          <p className="autotest-sub">
            {total === 0
              ? `${buildSuite('', {}).length} tests disponibles`
              : `${passed} / ${total} réussis${failed > 0 ? ` — ${failed} échoués` : ''}`
            }
          </p>
        </div>
        <div className="autotest-actions">
          {status !== STATUS.running && (
            <button className="btn-run" onClick={run}>
              ▶ Lancer les tests
            </button>
          )}
          {status === STATUS.running && (
            <button className="btn-stop" onClick={stop}>
              ■ Arrêter
            </button>
          )}
          {status === STATUS.done && (
            <button className="btn-reset" onClick={reset}>
              ↺ Réinitialiser
            </button>
          )}
        </div>
      </div>

      {status === STATUS.running && total === 0 && (
        <div className="autotest-waiting">Connexion à {baseUrl}…</div>
      )}

      {status === STATUS.done && (
        <div className={`autotest-summary ${failed === 0 ? 'all-pass' : 'some-fail'}`}>
          {failed === 0
            ? `✓ Tous les tests sont passés (${passed}/${total})`
            : `✗ ${failed} test(s) échoué(s) sur ${total}`
          }
        </div>
      )}

      {groups.map(g => {
        const gPass = g.items.filter(i => i.ok).length
        const gFail = g.items.filter(i => !i.ok).length
        return (
          <div key={g.name} className="test-group">
            <div className="test-group-header">
              <span className="test-group-name">{g.name}</span>
              <span className={`test-group-score ${gFail > 0 ? 'fail' : 'pass'}`}>
                {gPass}/{g.items.length}
              </span>
            </div>
            {g.items.map((r, i) => (
              <TestRow key={i} result={r} />
            ))}
          </div>
        )
      })}

      {status === STATUS.running && currentIdx >= 0 && (
        <div className="autotest-progress">
          <span className="spinner-dark" />
          Test {currentIdx + 1} / {buildSuite('', {}).length}…
        </div>
      )}
    </div>
  )
}

function TestRow({ result }) {
  const [open, setOpen] = useState(!result.ok)

  return (
    <div className={`test-row ${result.ok ? 'pass' : 'fail'}`}>
      <div className="test-row-main" onClick={() => !result.ok && setOpen(o => !o)}>
        <span className="test-icon">{result.ok ? '✓' : '✗'}</span>
        <span className="test-label">{result.label}</span>
        {result.res && (
          <span className={`test-status-code ${result.ok ? 'ok' : 'bad'}`}>
            {result.res.status}
          </span>
        )}
        {result.res?.time > 0 && (
          <span className="test-time">{result.res.time}ms</span>
        )}
        {!result.ok && <span className="test-expand">{open ? '▾' : '▸'}</span>}
      </div>
      {!result.ok && open && (
        <div className="test-detail">
          {result.issues.map((msg, i) => (
            <div key={i} className="test-issue">— {msg}</div>
          ))}
          {result.res?.body !== undefined && (
            <pre className="test-body">{JSON.stringify(result.res.body, null, 2)}</pre>
          )}
        </div>
      )}
    </div>
  )
}
