import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import CustomSelect from '../components/CustomSelect';
import MonumentMap from '../components/MonumentMap';
import StatusBadge from '../components/StatusBadge';
import snapshot from '../generated/snapshot.json';
import { useSiteOrigin } from '../lib/site';

const TYPES = [
  { value: 'national', label: 'National (N- prefix)' },
  { value: 'state', label: 'State-protected (S- prefix)' },
];

export default function HomePage() {
  const origin = useSiteOrigin();
  const [queryText, setQueryText] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [items, setItems] = useState(snapshot.monuments);
  const [totalMatched, setTotalMatched] = useState(snapshot.meta.counts.items);
  const [selectedAsiId, setSelectedAsiId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runFilter(e) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    setSelectedAsiId(null);

    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (stateFilter) params.set('state', stateFilter);
    if (typeFilter) params.set('type', typeFilter);
    params.set('limit', '30');

    try {
      const res = await fetch(`/v1/monuments?${params.toString()}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || `HTTP ${res.status}`);
      } else {
        setItems(json.data);
        setTotalMatched(json.meta?.total_matched ?? json.data.length);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>India ASI Protected Monuments API</h1>
        <p className="hero-lead">
          Keyless JSON REST API indexing {snapshot.meta.counts.items.toLocaleString('en-IN')} Wikidata ASI Monument ID (P1371) records across {snapshot.meta.counts.states} Indian states and union territories. Wikidata CC0 copy, not the official ASI notification list.
        </p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.items.toLocaleString('en-IN')}</span>
            <span className="metric-label">Total Monuments</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.national.toLocaleString('en-IN')}</span>
            <span className="metric-label">National (N-)</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.state.toLocaleString('en-IN')}</span>
            <span className="metric-label">State-Protected (S-)</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.counts.with_coordinates.toLocaleString('en-IN')}</span>
            <span className="metric-label">Geocoded Sites</span>
          </div>
        </div>

        <div className="hero-actions">
          <Link to="/asi-monuments-list" className="btn-primary">
            ASI protected monuments list, state wise
          </Link>
          <Link to="/playground" className="btn-secondary">
            Open Playground
          </Link>
          <Link to="/docs" className="btn-secondary">
            Read API Docs
          </Link>
        </div>
      </section>

      <section className="card">
        <h2>Explore Protected Monuments &amp; Map</h2>
        <p className="section-sub">
          Filter live via <code>GET /v1/monuments</code>. Showing up to 30 of {totalMatched.toLocaleString('en-IN')} matching records; sites with coordinates plot on the map below.
        </p>

        <form className="lookup-form" onSubmit={runFilter}>
          <div className="field-group">
            <label htmlFor="home-query">Monument Name, District or ASI ID</label>
            <input
              id="home-query"
              type="text"
              placeholder="e.g. Gooty Fort, S-BR-2, Hampi"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
          </div>

          <CustomSelect
            id="home-state"
            label="State / Union Territory"
            value={stateFilter}
            onChange={setStateFilter}
            options={snapshot.states.map((s) => ({
              value: s.state,
              label: `${s.state} (${s.total})`,
            }))}
            placeholder="All states"
          />

          <CustomSelect
            id="home-type"
            label="Protection Type"
            value={typeFilter}
            onChange={setTypeFilter}
            options={TYPES}
            placeholder="All types"
          />

          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Searching...' : 'Filter Monuments'}
            </button>
          </div>
        </form>

        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="map-legend">
          <span className="legend-item">
            <span className="legend-dot national" aria-hidden="true" />
            National Monument (N-)
          </span>
          <span className="legend-item">
            <span className="legend-dot state" aria-hidden="true" />
            State-Protected Monument (S-)
          </span>
        </div>

        <MonumentMap monuments={items} selectedAsiId={selectedAsiId} onSelectMonument={setSelectedAsiId} />

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ASI ID</th>
                <th>Monument</th>
                <th>Type</th>
                <th>District / Location</th>
                <th>State</th>
                <th>Links</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6}>No monuments matched those filters. Clear a field and filter again.</td>
                </tr>
              ) : (
                items.map((m) => (
                  <tr key={m.asi_id}>
                    <td className="mono">{m.asi_id}</td>
                    <td>
                      <strong>{m.name}</strong>
                    </td>
                    <td>
                      <StatusBadge type={m.protection_type} />
                    </td>
                    <td>{m.located_in || '—'}</td>
                    <td>{m.state || '—'}</td>
                    <td>
                      {m.coordinates ? (
                        <button type="button" className="row-focus-btn" onClick={() => setSelectedAsiId(m.asi_id)}>
                          Map
                        </button>
                      ) : null}{' '}
                      <a href={m.wikidata_url} target="_blank" rel="noopener noreferrer">
                        {m.qid}
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="split-grid">
        <div className="card">
          <h2>Top States by Monument Count</h2>
          <p className="section-sub">
            Sample breakdown from <code>GET /v1/states</code>.
          </p>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>State / UT</th>
                  <th>National</th>
                  <th>State</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.states.slice(0, 6).map((s) => (
                  <tr key={s.state}>
                    <td>{s.state}</td>
                    <td className="mono">{s.national}</td>
                    <td className="mono">{s.state_protected}</td>
                    <td className="mono">{s.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>Quickstart Request</h2>
          <p className="section-sub">
            Look up a monument by ASI ID or search geocoded sites within a Haversine radius.
          </p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/monuments/S-BR-2"`} />
          <p className="section-sub">
            Read the <Link to="/guides/querying-monuments-by-state-and-radius">state &amp; nearby query guide</Link> or check <Link to="/status">dataset status</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
