import { useMemo, useState } from 'react'
import { classifyWithBaselineRegex, countRowsWithTheme } from '../../lib/baselineRegex.js'
import { wilsonInterval } from '../../lib/wilson.js'
import { isProxySilent } from '../../lib/proxySilent.js'

export default function DiscoveryEngine() {
  const [text, setText] = useState('')
  const [rows, setRows] = useState([])
  const [source, setSource] = useState('Customer transcript')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ ratingBand: 'all', category: 'all', city: 'all', household: 'all', source: 'all' })
  const [aiLoading, setAiLoading] = useState(false)
  const [aiItems, setAiItems] = useState([])

  async function loadPublicSample() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('./data/ingested.json')
      if (!response.ok) {
        throw new Error('The deduplicated public evidence file could not be loaded.')
      }
      const reviews = await response.json()
      if (!Array.isArray(reviews)) {
        throw new Error('Evidence files returned an unexpected format.')
      }
      setRows(reviews.map((item) => ({
        id: item.id,
        source: item.source === 'apple' ? 'Apple App Store' : 'Google Play',
        sourceKey: item.source,
        text: item.text,
        rating: item.rating,
        date: item.date,
        url: item.url,
        category: 'unknown',
        city: null,
        household_type: 'unknown',
        rebook_signal: 'unclear',
        proxy_silent: isProxySilent(`${item.title || ''} ${item.text || ''}`),
      })))
    } catch (loadError) {
      setRows([])
      setError(loadError instanceof Error ? loadError.message : 'Evidence could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  function analyze() {
    const items = text.split('\n').map((item) => item.trim()).filter(Boolean)
    if (items.length === 0) {
      setError('Paste at least one customer statement, with one statement per line.')
      return
    }
    setError('')
    setRows((current) => [
      ...items.map((item, index) => ({
        id: `pasted-${Date.now()}-${index}`,
        source,
        sourceKey: 'forum',
        text: item,
        rating: null,
        date: 'User supplied',
        url: null,
        category: 'unknown',
        city: null,
        household_type: 'unknown',
        rebook_signal: 'unclear',
        proxy_silent: isProxySilent(item),
      })),
      ...current,
    ])
  }

  async function classifyWithAI() {
    if (rows.length === 0) {
      setError('Load or paste evidence before running AI classification.')
      return
    }
    setAiLoading(true)
    setError('')
    try {
      const items = rows.slice(0, 20).map((row) => ({
        id: row.id || `${row.sourceKey}-${row.text.slice(0, 40)}-${row.rating || 'none'}`,
        source: row.sourceKey || 'forum',
        rating: row.rating ?? null,
        text: row.text,
      }))
      const response = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'AI classification failed')
      setAiItems(payload.items)
    } catch (classificationError) {
      setAiItems([])
      setError(classificationError instanceof Error ? classificationError.message : 'AI classification failed')
    } finally {
      setAiLoading(false)
    }
  }

  const filteredRows = useMemo(() => rows.filter((row) => {
    if (filters.source !== 'all' && row.sourceKey !== filters.source) return false
    if (filters.category !== 'all' && row.category !== filters.category) return false
    if (filters.city !== 'all' && row.city !== filters.city) return false
    if (filters.household !== 'all' && row.household_type !== filters.household) return false
    if (filters.ratingBand !== 'all') {
      const rating = row.rating
      if (filters.ratingBand === '1-2' && !(rating >= 1 && rating <= 2)) return false
      if (filters.ratingBand === '3' && rating !== 3) return false
      if (filters.ratingBand === '4-5' && !(rating >= 4 && rating <= 5)) return false
      if (filters.ratingBand === 'proxy' && !row.proxy_silent) return false
    }
    return true
  }), [filters, rows])

  const opportunities = useMemo(() => {
    const totals = {}
    filteredRows.forEach((row) => classifyWithBaselineRegex(row.text).forEach((hit) => {
      totals[hit.label] = (totals[hit.label] || 0) + hit.score
    }))
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [filteredRows])

  return (
    <div className="shell engine">
      <header className="engine-head">
        <p className="eyebrow">DISCOVERY ENGINE · BASELINE + PUBLIC DATA</p>
        <h1>From noise to comparable customer opportunities</h1>
      </header>
      <section className="grid">
        <div className="card">
          <h2>Gather evidence</h2>
          <label htmlFor="evidence-source">Source type
            <select id="evidence-source" value={source} onChange={(event) => setSource(event.target.value)}>
              <option>Customer transcript</option>
              <option>App review</option>
              <option>Community post</option>
              <option>Complaint forum</option>
              <option>YouTube comment</option>
            </select>
          </label>
          <label htmlFor="evidence-text">Customer statements
            <textarea
              id="evidence-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste one customer statement per line…"
            />
          </label>
          <div className="actions">
            <button className="primary" type="button" onClick={analyze}>Analyze text</button>
            <button type="button" onClick={loadPublicSample} disabled={loading}>
              {loading ? 'Loading public evidence…' : 'Load public app reviews'}
            </button>
            <button type="button" onClick={classifyWithAI} disabled={aiLoading}>
              {aiLoading ? 'Classifying…' : 'Run AI classification'}
            </button>
          </div>
          {loading && <p className="status-message" role="status">Loading evidence sources…</p>}
          {error && <p className="status-message error" role="alert">{error}</p>}
        </div>

        <div className="card">
          <h2>Opportunity comparison</h2>
          {rows.length === 0 ? (
            <p className="muted">No evidence loaded. Load a public source or paste customer statements.</p>
          ) : opportunities.length === 0 ? (
            <p className="muted">No comparable themes found.</p>
          ) : opportunities.map(([label, score]) => {
            const maxScore = Math.max(...opportunities.map((item) => item[1]))
            const width = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
            return (
              <div className="bar-row" key={label}>
                <span>{label}</span>
                <div role="img" aria-label={`${label}: ${width} percent of maximum theme score`}>
                  <i style={{ width: `${width}%` }} />
                </div>
                <b aria-label={`${score} points`}>{score}</b>
              </div>
            )
          })}
          <p className="method">
            This phase uses a transparent baseline regex. It is not an AI model or source of causal findings.
            Silent non-returners require first-party research.
          </p>
        </div>
      </section>

      <section className="card bias-panel" aria-label="Evidence bias and filters">
        <h2>Evidence cuts and bias panel</h2>
        <div className="filters">
          <label>Rating band
            <select value={filters.ratingBand} onChange={(event) => setFilters((current) => ({ ...current, ratingBand: event.target.value }))}>
              <option value="all">All ratings</option>
              <option value="1-2">1–2 stars</option>
              <option value="3">3 stars</option>
              <option value="4-5">4–5 stars</option>
              <option value="proxy">Proxy silent only</option>
            </select>
          </label>
          <label>Source
            <select value={filters.source} onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))}>
              <option value="all">All sources</option>
              <option value="apple">Apple</option>
              <option value="play">Google Play</option>
              <option value="forum">Customer/community text</option>
            </select>
          </label>
          <label>Category
            <select value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}>
              <option value="all">All categories</option>
              <option value="ac">AC</option>
              <option value="deep_clean">Deep cleaning</option>
              <option value="plumbing">Plumbing</option>
              <option value="salon">Salon</option>
              <option value="pest">Pest</option>
              <option value="unknown">Unknown</option>
            </select>
          </label>
          <label>City
            <select value={filters.city} onChange={(event) => setFilters((current) => ({ ...current, city: event.target.value }))}>
              <option value="all">All cities</option>
              <option value="unknown">Unknown</option>
            </select>
          </label>
          <label>Household
            <select value={filters.household} onChange={(event) => setFilters((current) => ({ ...current, household: event.target.value }))}>
              <option value="all">All household types</option>
              <option value="solo">Solo</option>
              <option value="couple">Couple</option>
              <option value="family_kids">Family with children</option>
              <option value="flatmates">Flatmates</option>
              <option value="seniors">Seniors</option>
              <option value="unknown">Unknown</option>
            </select>
          </label>
        </div>
        <div className="bias-stats">
          <span><b>{filteredRows.length}</b> evidence items</span>
          <span><b>{filteredRows.filter((row) => row.rating >= 1 && row.rating <= 2).length}</b> low-rating</span>
          <span><b>{filteredRows.filter((row) => row.rating === 3).length}</b> mid-rating</span>
          <span><b>{filteredRows.filter((row) => row.rating >= 4 && row.rating <= 5).length}</b> positive-rating</span>
          <span><b>{filteredRows.filter((row) => row.proxy_silent).length}</b> proxy-silent</span>
        </div>
        {filteredRows.length < 15 && (
          <p className="status-message error" role="status">
            Warning: n &lt; 15. Theme proportions and Wilson intervals are not robust.
          </p>
        )}
        {opportunities.map(([label]) => {
          const matchingRows = countRowsWithTheme(filteredRows, label)
          const interval = wilsonInterval(matchingRows, filteredRows.length)
          return (
            <p className="muted" key={label}>
              {label}: {matchingRows}/{filteredRows.length} reviews ({filteredRows.length ? `${Math.round((matchingRows / filteredRows.length) * 100)}%` : '0%'}); Wilson 95% interval {Math.round(interval.low * 100)}–{Math.round(interval.high * 100)}%.
            </p>
          )
        })}
      </section>

      <section className="card evidence-table">
        <h2>Evidence ({filteredRows.length})</h2>
        {filteredRows.length === 0 ? (
          <p className="muted">Evidence rows will appear here after loading or analysis.</p>
        ) : filteredRows.slice(0, 30).map((row, index) => (
          <article key={`${row.source}-${index}`}>
            <span className={`source ${row.source === 'Apple App Store' ? 'apple' : ''}`}>
              {row.source}{row.rating ? ` · ${row.rating}★` : ''}
            </span>
            <p>{row.text}</p>
            <div aria-label="Baseline themes">
              {classifyWithBaselineRegex(row.text).map((hit) => (
                <mark key={hit.key}>{hit.label}</mark>
              ))}
            </div>
            {aiItems.find((item) => item.reason_quote && row.text.includes(item.reason_quote)) && (
              <div aria-label="AI theme">
                <mark>{aiItems.find((item) => item.reason_quote && row.text.includes(item.reason_quote)).theme}</mark>
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  )
}
