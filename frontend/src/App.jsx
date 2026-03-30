import { useState, useCallback } from 'react'

// ─── Helpers ────────────────────────────────────────────────────────────────

function MethodBadge({ method }) {
  return <span className={`method-badge ${method}`}>{method}</span>
}

function ResponsePanel({ response }) {
  if (!response) return null
  const isOk = response.status >= 200 && response.status < 300
  return (
    <div className="response-panel">
      <div className="response-header">
        <span className={`status-badge ${isOk ? 'ok' : 'error'}`}>
          {response.status} {response.statusText}
        </span>
        <span className="response-time">{response.time} ms</span>
      </div>
      <pre className="response-body">
        {typeof response.body === 'string'
          ? response.body
          : JSON.stringify(response.body, null, 2)}
      </pre>
    </div>
  )
}

async function callApi(baseUrl, method, path, body = null) {
  const start = Date.now()
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  }
  if (body !== null) options.body = JSON.stringify(body)

  let status, statusText, responseBody
  try {
    const res = await fetch(`${baseUrl}${path}`, options)
    status = res.status
    statusText = res.statusText
    const text = await res.text()
    try { responseBody = JSON.parse(text) } catch { responseBody = text }
  } catch (err) {
    return { status: 0, statusText: 'Network Error', body: err.message, time: Date.now() - start }
  }
  return { status, statusText, body: responseBody, time: Date.now() - start }
}

// ─── Sections ───────────────────────────────────────────────────────────────

function CreateAccount({ baseUrl }) {
  const [titulaire, setTitulaire] = useState('')
  const [soldeInitial, setSoldeInitial] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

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
      <h2>Créer un compte</h2>
      <div className="endpoint-badge">
        <MethodBadge method="POST" />
        <span className="path-label">/api/comptes</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Titulaire</label>
          <input
            value={titulaire}
            onChange={e => setTitulaire(e.target.value)}
            placeholder="Jean Dupont"
            required
          />
        </div>
        <div className="form-group">
          <label>Solde initial (€)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={soldeInitial}
            onChange={e => setSoldeInitial(e.target.value)}
            placeholder="150.00"
            required
          />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          Envoyer
        </button>
      </form>
      <ResponsePanel response={response} />
    </div>
  )
}

function GetAccount({ baseUrl }) {
  const [id, setId] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'GET', `/api/comptes/${id}`)
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <h2>Obtenir un compte</h2>
      <div className="endpoint-badge">
        <MethodBadge method="GET" />
        <span className="path-label">/api/comptes/{'{id}'}</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input
            type="number"
            min="1"
            value={id}
            onChange={e => setId(e.target.value)}
            placeholder="1"
            required
          />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          Envoyer
        </button>
      </form>
      <ResponsePanel response={response} />
    </div>
  )
}

function Depot({ baseUrl }) {
  const [id, setId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', `/api/comptes/${id}/depot`, {
      montant: parseFloat(montant),
    })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <h2>Dépôt</h2>
      <div className="endpoint-badge">
        <MethodBadge method="POST" />
        <span className="path-label">/api/comptes/{'{id}'}/depot</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input
            type="number"
            min="1"
            value={id}
            onChange={e => setId(e.target.value)}
            placeholder="1"
            required
          />
        </div>
        <div className="form-group">
          <label>Montant (€)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={montant}
            onChange={e => setMontant(e.target.value)}
            placeholder="50.00"
            required
          />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          Envoyer
        </button>
      </form>
      <ResponsePanel response={response} />
    </div>
  )
}

function Retrait({ baseUrl }) {
  const [id, setId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const res = await callApi(baseUrl, 'POST', `/api/comptes/${id}/retrait`, {
      montant: parseFloat(montant),
    })
    setResponse(res)
    setLoading(false)
  }

  return (
    <div className="card">
      <h2>Retrait</h2>
      <div className="endpoint-badge">
        <MethodBadge method="POST" />
        <span className="path-label">/api/comptes/{'{id}'}/retrait</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID du compte</label>
          <input
            type="number"
            min="1"
            value={id}
            onChange={e => setId(e.target.value)}
            placeholder="1"
            required
          />
        </div>
        <div className="form-group">
          <label>Montant (€)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={montant}
            onChange={e => setMontant(e.target.value)}
            placeholder="20.00"
            required
          />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          Envoyer
        </button>
      </form>
      <ResponsePanel response={response} />
    </div>
  )
}

function Virement({ baseUrl }) {
  const [sourceId, setSourceId] = useState('')
  const [destId, setDestId] = useState('')
  const [montant, setMontant] = useState('')
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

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
      <h2>Virement</h2>
      <div className="endpoint-badge">
        <MethodBadge method="POST" />
        <span className="path-label">/api/comptes/virement</span>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>ID compte source</label>
          <input
            type="number"
            min="1"
            value={sourceId}
            onChange={e => setSourceId(e.target.value)}
            placeholder="1"
            required
          />
        </div>
        <div className="form-group">
          <label>ID compte destination</label>
          <input
            type="number"
            min="1"
            value={destId}
            onChange={e => setDestId(e.target.value)}
            placeholder="2"
            required
          />
        </div>
        <div className="form-group">
          <label>Montant (€)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={montant}
            onChange={e => setMontant(e.target.value)}
            placeholder="30.00"
            required
          />
        </div>
        <button className="btn-send" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          Envoyer
        </button>
      </form>
      <ResponsePanel response={response} />
    </div>
  )
}

function ListAccounts({ baseUrl }) {
  const [accounts, setAccounts] = useState(null)
  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleFetch = useCallback(async () => {
    setLoading(true)
    const res = await callApi(baseUrl, 'GET', '/api/comptes')
    setResponse(res)
    if (res.status === 200 && Array.isArray(res.body)) {
      setAccounts(res.body)
    } else {
      setAccounts(null)
    }
    setLoading(false)
  }, [baseUrl])

  return (
    <div className="card full">
      <h2>
        Liste des comptes
        <button className="refresh-btn" onClick={handleFetch} disabled={loading}>
          {loading ? 'Chargement…' : '⟳ Actualiser'}
        </button>
      </h2>
      <div className="endpoint-badge">
        <MethodBadge method="GET" />
        <span className="path-label">/api/comptes</span>
      </div>

      {accounts === null && response === null && (
        <div className="empty-state">Cliquez sur Actualiser pour charger les comptes.</div>
      )}

      {accounts !== null && accounts.length === 0 && (
        <div className="empty-state">Aucun compte trouvé.</div>
      )}

      {accounts !== null && accounts.length > 0 && (
        <table className="accounts-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Titulaire</th>
              <th>Solde (€)</th>
            </tr>
          </thead>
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

      <ResponsePanel response={response} />
    </div>
  )
}

// ─── Tabs config ─────────────────────────────────────────────────────────────

const TABS = [
  { key: 'list',   label: 'Liste comptes' },
  { key: 'create', label: 'Créer compte' },
  { key: 'get',    label: 'Obtenir compte' },
  { key: 'depot',  label: 'Dépôt' },
  { key: 'retrait',label: 'Retrait' },
  { key: 'virement',label: 'Virement' },
]

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [baseUrl, setBaseUrl] = useState('http://localhost:8080')
  const [activeTab, setActiveTab] = useState('list')

  return (
    <div className="app">
      <header>
        <h1>API Bancaire — Testeur</h1>
        <p>Testez les endpoints REST de votre API Spring Boot.</p>
      </header>

      <div className="config-bar">
        <label>Base URL</label>
        <input
          value={baseUrl}
          onChange={e => setBaseUrl(e.target.value.replace(/\/$/, ''))}
          placeholder="http://localhost:8080"
        />
      </div>

      <div className="tabs">
        {TABS.map(tab => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="main-grid">
        {activeTab === 'list'     && <ListAccounts baseUrl={baseUrl} />}
        {activeTab === 'create'   && <CreateAccount baseUrl={baseUrl} />}
        {activeTab === 'get'      && <GetAccount baseUrl={baseUrl} />}
        {activeTab === 'depot'    && <Depot baseUrl={baseUrl} />}
        {activeTab === 'retrait'  && <Retrait baseUrl={baseUrl} />}
        {activeTab === 'virement' && <Virement baseUrl={baseUrl} />}
      </div>
    </div>
  )
}
