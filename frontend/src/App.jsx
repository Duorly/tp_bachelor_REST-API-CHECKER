import { useState, useCallback } from 'react'
import AutoTest from './AutoTest.jsx'

// ─── API helper ──────────────────────────────────────────────────────────────

async function callApi(baseUrl, method, path, body = null) {
  const start = Date.now()
  const options = { method, headers: { 'Content-Type': 'application/json' } }
  if (body !== null) options.body = JSON.stringify(body)

  let status, statusText, responseBody
  try {
    const res = await fetch(`${baseUrl}${path}`, options)
    status = res.status
    statusText = res.statusText
    const text = await res.text()
    try { responseBody = JSON.parse(text) } catch { responseBody = text }
  } catch (err) {
    return { status: 0, statusText: 'Erreur réseau (CORS ou serveur injoignable)', body: err.message, time: Date.now() - start }
  }
  return { status, statusText, body: responseBody, time: Date.now() - start }
}

// ─── Contract validation ──────────────────────────────────────────────────────

function validateResponse(response, spec) {
  if (!response) return null
  const issues = []

  if (!spec.expectedStatuses.includes(response.status)) {
    issues.push(`Code HTTP ${response.status} reçu, attendu : ${spec.expectedStatuses.join(' ou ')}`)
  }

  if (spec.expectedFields && response.status === spec.expectedStatuses[0]) {
    const body = response.body
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
      for (const field of spec.expectedFields) {
        if (!(field in body)) {
          issues.push(`Champ manquant dans la réponse : "${field}"`)
        }
      }
    }
  }

  if (spec.expectArray && response.status === 200) {
    if (!Array.isArray(response.body)) {
      issues.push('La réponse devrait être un tableau JSON')
    } else if (response.body.length > 0) {
      const item = response.body[0]
      for (const field of (spec.arrayItemFields || [])) {
        if (!(field in item)) {
          issues.push(`Champ manquant dans les éléments du tableau : "${field}"`)
        }
      }
    }
  }

  if (spec.expectPage && response.status === 200) {
    const body = response.body
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      issues.push('La réponse devrait être un objet Page (pas un tableau brut)')
    } else {
      for (const field of ['content', 'totalElements', 'totalPages', 'pageable']) {
        if (!(field in body)) issues.push(`Champ de pagination manquant : "${field}"`)
      }
      if (Array.isArray(body.content) && body.content.length > 0) {
        const op = body.content[0]
        for (const field of ['id', 'dateOperation', 'type', 'montant']) {
          if (!(field in op)) issues.push(`Champ manquant dans content[] : "${field}"`)
        }
        const validTypes = ['DEPOT', 'RETRAIT', 'VIREMENT_EMIS', 'VIREMENT_RECU']
        if (op.type && !validTypes.includes(op.type)) {
          issues.push(`Type d'opération invalide : "${op.type}" (attendu : ${validTypes.join(', ')})`)
        }
      }
    }
  }

  return issues
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

function MethodBadge({ method }) {
  return <span className={`method-badge ${method}`}>{method}</span>
}

function ContractHint({ request, response }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="contract-hint">
      <button className="hint-toggle" onClick={() => setOpen(o => !o)}>
        {open ? '▾' : '▸'} Contrat JSON attendu
      </button>
      {open && (
        <div className="hint-body">
          {request && (
            <div>
              <div className="hint-label">Corps de la requête</div>
              <pre className="hint-pre">{JSON.stringify(request, null, 2)}</pre>
            </div>
          )}
          {response && (
            <div>
              <div className="hint-label">Corps de la réponse</div>
              <pre className="hint-pre">{JSON.stringify(response, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ValidationResult({ issues }) {
  if (!issues) return null
  const isOk = issues.length === 0
  return (
    <div className={`validation-result ${isOk ? 'valid' : 'invalid'}`}>
      <span className="val-icon">{isOk ? '✓' : '✗'}</span>
      {isOk
        ? 'Réponse conforme au contrat'
        : <ul>{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul>
      }
    </div>
  )
}

function ResponsePanel({ response, spec }) {
  if (!response) return null
  const isOk = response.status >= 200 && response.status < 300
  const issues = spec ? validateResponse(response, spec) : null

  return (
    <div className="response-panel">
      <div className="response-header">
        <span className={`status-badge ${isOk ? 'ok' : 'error'}`}>
          {response.status || '—'} {response.statusText}
        </span>
        {response.time > 0 && <span className="response-time">{response.time} ms</span>}
      </div>
      <pre className="response-body">
        {typeof response.body === 'string'
          ? response.body
          : JSON.stringify(response.body, null, 2)}
      </pre>
      <ValidationResult issues={issues} />
    </div>
  )
}

// ─── Operation type badge ─────────────────────────────────────────────────────

const OP_TYPE_LABELS = {
  DEPOT:          { label: 'DEPOT',          cls: 'op-depot' },
  RETRAIT:        { label: 'RETRAIT',        cls: 'op-retrait' },
  VIREMENT_EMIS:  { label: 'VIREMENT_EMIS',  cls: 'op-virement-emis' },
  VIREMENT_RECU:  { label: 'VIREMENT_RECU',  cls: 'op-virement-recu' },
}

function OpTypeBadge({ type }) {
  const info = OP_TYPE_LABELS[type] || { label: type, cls: '' }
  return <span className={`op-type-badge ${info.cls}`}>{info.label}</span>
}

// ─── Endpoint cards ────────────────────────────────────────────────────────────

function CreateAccount({ baseUrl }) {
  const [titulaire, setTitulaire] = useState('')
  const [soldeInitial, setSoldeInitial] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [201], expectedFields: ['id', 'titulaire', 'solde'] }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', '/api/comptes', {
      titulaire,
      soldeInitial: parseFloat(soldeInitial),
    })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Créer un compte</h2>
        <div className="endpoint-badge">
          <MethodBadge method="POST" />
          <span className="path-label">/api/comptes</span>
          <span className="expected-status">→ 201</span>
        </div>
      </div>
      <ContractHint
        request={{ titulaire: 'Jean Dupont', soldeInitial: 150.50 }}
        response={{ id: 1, titulaire: 'Jean Dupont', solde: 150.50 }}
      />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>titulaire</label>
          <input value={titulaire} onChange={e => setTitulaire(e.target.value)} placeholder="Jean Dupont" required />
        </div>
        <div className="form-group">
          <label>soldeInitial (€)</label>
          <input type="number" step="0.01" min="0" value={soldeInitial} onChange={e => setSoldeInitial(e.target.value)} placeholder="150.00" required />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

function GetAllAccounts({ baseUrl }) {
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200], expectArray: true, arrayItemFields: ['id', 'titulaire', 'solde'] }

  const handleFetch = useCallback(async () => {
    setLoading(true)
    const res = await callApi(baseUrl, 'GET', '/api/comptes')
    setResponse(res)
    setLoading(false)
  }, [baseUrl])

  const accounts = response?.status === 200 && Array.isArray(response.body) ? response.body : null

  return (
    <div className="card full">
      <div className="card-header">
        <h2>
          Liste des comptes
          <button className="refresh-btn" onClick={handleFetch} disabled={loading}>
            {loading ? 'Chargement…' : '⟳ Actualiser'}
          </button>
        </h2>
        <div className="endpoint-badge">
          <MethodBadge method="GET" />
          <span className="path-label">/api/comptes</span>
          <span className="expected-status">→ 200</span>
        </div>
      </div>
      <ContractHint
        response={[
          { id: 1, titulaire: 'Jean Dupont', solde: 150.50 },
          { id: 2, titulaire: 'Alice Martin', solde: 300.00 },
        ]}
      />
      {accounts === null && !response && <div className="empty-state">Cliquez sur Actualiser pour charger les comptes.</div>}
      {accounts !== null && accounts.length === 0 && <div className="empty-state">Aucun compte trouvé.</div>}
      {accounts !== null && accounts.length > 0 && (
        <table className="accounts-table">
          <thead><tr><th>id</th><th>titulaire</th><th>solde (€)</th></tr></thead>
          <tbody>
            {accounts.map(acc => (
              <tr key={acc.id}>
                <td>{acc.id}</td>
                <td>{acc.titulaire}</td>
                <td>{typeof acc.solde === 'number' ? acc.solde.toFixed(2) : acc.solde}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

function GetAccount({ baseUrl }) {
  const [id, setId] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200, 404], expectedFields: ['id', 'titulaire', 'solde'] }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'GET', `/api/comptes/${id}`)
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Consulter un compte</h2>
        <div className="endpoint-badge">
          <MethodBadge method="GET" />
          <span className="path-label">/api/comptes/{'{id}'}</span>
          <span className="expected-status">→ 200 / 404</span>
        </div>
      </div>
      <ContractHint response={{ id: 1, titulaire: 'Jean Dupont', solde: 150.50 }} />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input type="number" min="1" value={id} onChange={e => setId(e.target.value)} placeholder="1" required />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

function Depot({ baseUrl }) {
  const [id, setId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200, 400, 404], expectedFields: ['id', 'titulaire', 'solde'] }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', `/api/comptes/${id}/depot`, { montant: parseFloat(montant) })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Dépôt</h2>
        <div className="endpoint-badge">
          <MethodBadge method="POST" />
          <span className="path-label">/api/comptes/{'{id}'}/depot</span>
          <span className="expected-status">→ 200 / 400 / 404</span>
        </div>
      </div>
      <ContractHint
        request={{ montant: 50.00 }}
        response={{ id: 1, titulaire: 'Jean Dupont', solde: 200.50 }}
      />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input type="number" min="1" value={id} onChange={e => setId(e.target.value)} placeholder="1" required />
        </div>
        <div className="form-group">
          <label>montant (€)</label>
          <input type="number" step="0.01" min="0.01" value={montant} onChange={e => setMontant(e.target.value)} placeholder="50.00" required />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

function Retrait({ baseUrl }) {
  const [id, setId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200, 400, 404], expectedFields: ['id', 'titulaire', 'solde'] }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', `/api/comptes/${id}/retrait`, { montant: parseFloat(montant) })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Retrait</h2>
        <div className="endpoint-badge">
          <MethodBadge method="POST" />
          <span className="path-label">/api/comptes/{'{id}'}/retrait</span>
          <span className="expected-status">→ 200 / 400 / 404</span>
        </div>
      </div>
      <ContractHint
        request={{ montant: 20.00 }}
        response={{ id: 1, titulaire: 'Jean Dupont', solde: 180.50 }}
      />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input type="number" min="1" value={id} onChange={e => setId(e.target.value)} placeholder="1" required />
        </div>
        <div className="form-group">
          <label>montant (€)</label>
          <input type="number" step="0.01" min="0.01" value={montant} onChange={e => setMontant(e.target.value)} placeholder="20.00" required />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

function Virement({ baseUrl }) {
  const [sourceId, setSourceId] = useState('')
  const [destId, setDestId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200, 400, 404], expectedFields: ['message'] }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', '/api/comptes/virement', {
      compteSourceId: parseInt(sourceId),
      compteDestinationId: parseInt(destId),
      montant: parseFloat(montant),
    })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Virement</h2>
        <div className="endpoint-badge">
          <MethodBadge method="POST" />
          <span className="path-label">/api/comptes/virement</span>
          <span className="expected-status">→ 200 / 400 / 404</span>
        </div>
      </div>
      <ContractHint
        request={{ compteSourceId: 1, compteDestinationId: 2, montant: 30.00 }}
        response={{ message: 'Virement effectué avec succès' }}
      />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>compteSourceId</label>
          <input type="number" min="1" value={sourceId} onChange={e => setSourceId(e.target.value)} placeholder="1" required />
        </div>
        <div className="form-group">
          <label>compteDestinationId</label>
          <input type="number" min="1" value={destId} onChange={e => setDestId(e.target.value)} placeholder="2" required />
        </div>
        <div className="form-group">
          <label>montant (€)</label>
          <input type="number" step="0.01" min="0.01" value={montant} onChange={e => setMontant(e.target.value)} placeholder="30.00" required />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>
      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

// ─── Operations (TP Partie 2) ─────────────────────────────────────────────────

function Operations({ baseUrl }) {
  const [id, setId] = useState('')
  const [page, setPage] = useState('0')
  const [size, setSize] = useState('10')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const spec = { expectedStatuses: [200, 404], expectPage: true }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(
      baseUrl, 'GET',
      `/api/comptes/${id}/operations?page=${page}&size=${size}`
    )
    setResponse(res)
    setLoading(false)
  }

  const ops = response?.status === 200 && response.body?.content
  const meta = response?.status === 200 ? response.body : null

  return (
    <div className="card full">
      <div className="card-header">
        <h2>Historique des opérations</h2>
        <div className="endpoint-badge">
          <MethodBadge method="GET" />
          <span className="path-label">/api/comptes/{'{id}'}/operations</span>
          <span className="expected-status">→ 200 / 404</span>
        </div>
      </div>
      <ContractHint
        response={{
          content: [{ id: 1, dateOperation: '2023-10-27T10:15:30', type: 'DEPOT', montant: 50.00 }],
          pageable: { pageNumber: 0, pageSize: 5 },
          totalElements: 1,
          totalPages: 1,
        }}
      />

      <form onSubmit={handleSubmit} className="operations-form">
        <div className="form-group">
          <label>ID du compte</label>
          <input type="number" min="1" value={id} onChange={e => setId(e.target.value)} placeholder="1" required />
        </div>
        <div className="form-group">
          <label>page (défaut: 0)</label>
          <input type="number" min="0" value={page} onChange={e => setPage(e.target.value)} placeholder="0" />
        </div>
        <div className="form-group">
          <label>size (défaut: 10)</label>
          <input type="number" min="1" value={size} onChange={e => setSize(e.target.value)} placeholder="10" />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}Envoyer
        </button>
      </form>

      {meta && (
        <div className="pagination-meta">
          Page {(meta.pageable?.pageNumber ?? 0) + 1} / {meta.totalPages} —{' '}
          {meta.totalElements} opération(s) au total
        </div>
      )}

      {Array.isArray(ops) && ops.length === 0 && (
        <div className="empty-state">Aucune opération pour ce compte.</div>
      )}

      {Array.isArray(ops) && ops.length > 0 && (
        <table className="accounts-table ops-table">
          <thead>
            <tr><th>id</th><th>dateOperation</th><th>type</th><th>montant (€)</th></tr>
          </thead>
          <tbody>
            {ops.map(op => (
              <tr key={op.id}>
                <td>{op.id}</td>
                <td className="mono">{op.dateOperation}</td>
                <td><OpTypeBadge type={op.type} /></td>
                <td>{typeof op.montant === 'number' ? op.montant.toFixed(2) : op.montant}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ResponsePanel response={response} spec={spec} />
    </div>
  )
}

// ─── Tabs ──────────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'list',       label: 'GET /comptes',        group: 'tp1' },
  { key: 'create',     label: 'POST /comptes',        group: 'tp1' },
  { key: 'get',        label: 'GET /comptes/{id}',    group: 'tp1' },
  { key: 'depot',      label: 'POST /depot',          group: 'tp1' },
  { key: 'retrait',    label: 'POST /retrait',        group: 'tp1' },
  { key: 'virement',   label: 'POST /virement',       group: 'tp1' },
  { key: 'operations', label: 'GET /operations',      group: 'tp2' },
  { key: 'autotest',   label: '▶ Tests auto',          group: 'e2e' },
]

// ─── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [baseUrl, setBaseUrl] = useState('http://localhost:8080')
  const [activeTab, setActiveTab] = useState('list')

  const swaggerUrl = `${baseUrl}/swagger-ui.html`

  return (
    <div className="app">
      <header>
        <div className="header-top">
          <div>
            <h1>Testeur API Bancaire</h1>
            <p>Vérification du contrat REST — TP Spring Boot (Parties 1 &amp; 2)</p>
          </div>
          <a className="swagger-link" href={swaggerUrl} target="_blank" rel="noreferrer">
            Swagger UI ↗
          </a>
        </div>
      </header>

      <div className="config-bar">
        <label>Base URL</label>
        <input
          value={baseUrl}
          onChange={e => setBaseUrl(e.target.value.replace(/\/$/, ''))}
          placeholder="http://localhost:8080"
        />
        <span className="base-hint">Préfixe : /api</span>
      </div>

      <div className="tabs">
        <span className="tab-group-label">TP 1</span>
        {TABS.filter(t => t.group === 'tp1').map(tab => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
        <span className="tab-group-label tp2">TP 2</span>
        {TABS.filter(t => t.group === 'tp2').map(tab => (
          <button
            key={tab.key}
            className={`tab-btn tp2-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
        <span className="tab-group-label e2e">E2E</span>
        {TABS.filter(t => t.group === 'e2e').map(tab => (
          <button
            key={tab.key}
            className={`tab-btn e2e-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="main-grid">
        {activeTab === 'list'       && <GetAllAccounts baseUrl={baseUrl} />}
        {activeTab === 'create'     && <CreateAccount  baseUrl={baseUrl} />}
        {activeTab === 'get'        && <GetAccount     baseUrl={baseUrl} />}
        {activeTab === 'depot'      && <Depot          baseUrl={baseUrl} />}
        {activeTab === 'retrait'    && <Retrait        baseUrl={baseUrl} />}
        {activeTab === 'virement'   && <Virement       baseUrl={baseUrl} />}
        {activeTab === 'operations' && <Operations     baseUrl={baseUrl} />}
        {activeTab === 'autotest'   && <AutoTest       baseUrl={baseUrl} />}
      </div>
    </div>
  )
}
