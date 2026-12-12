import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import StatusBadge from '../components/StatusBadge';
import monData from '../generated/asi-monuments-list.json';
import { useSiteOrigin } from '../lib/site';

const PAGE_LIMIT = 24;

export default function MonumentsListPage() {
  const origin = useSiteOrigin();
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [queryText, setQueryText] = useState('');
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState(monData.sample_monuments);
  const [totalMatched, setTotalMatched] = useState(monData.meta.counts.items);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadPage(nextState, nextType, nextQ, nextOffset) {
    const q = String(nextQ ?? '').trim();
    if (nextState === 'ALL' && nextType === 'ALL' && !q && nextOffset === 0) {
      setItems(monData.sample_monuments);
      setTotalMatched(monData.meta.counts.items);
      setOffset(0);
      setError('');
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      limit: String(PAGE_LIMIT),
      offset: String(nextOffset),
    });
    if (nextState !== 'ALL') params.set('state', nextState);
    if (nextType !== 'ALL') params.set('type', nextType);
    if (q) params.set('q', q);

    try {
      const res = await fetch(`/v1/monuments?${params.toString()}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setItems([]);
        setError(json?.error?.message || `HTTP ${res.status}`);
        return;
      }
      setItems(Array.isArray(json.data) ? json.data : []);
      setTotalMatched(json.meta?.total_matched ?? (json.data || []).length);
      setOffset(nextOffset);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Failed to fetch monuments.');
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>ASI protected monuments list, state wise</h1>
        <p className="hero-lead">
          Browse {monData.meta.counts.items.toLocaleString('en-IN')} monument records across{' '}
          {monData.meta.counts.states} Indian states and union territories ({monData.meta.attribution}). Source is
          Wikidata items carrying ASI Monument ID (P1371), not the official ASI gazette count; ticket fees and entry
          booking are not served.
        </p>

        <form
          className="filter-bar"
          onSubmit={(e) => {
            e.preventDefault();
            loadPage(selectedState, selectedType, queryText, 0);
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}
        >
          <label>
            <span>State / UT</span>
            <select
              value={selectedState}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedState(next);
                loadPage(next, selectedType, queryText, 0);
              }}
            >
              <option value="ALL">All States ({monData.meta.counts.items.toLocaleString('en-IN')})</option>
              {monData.states.map((s) => (
                <option key={s.state} value={s.state}>
                  {s.state} ({s.total})
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Protection Type</span>
            <select
              value={selectedType}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedType(next);
                loadPage(selectedState, next, queryText, 0);
              }}
            >
              <option value="ALL">National &amp; State ({monData.meta.counts.items.toLocaleString('en-IN')})</option>
              <option value="national">National (N- prefix, {monData.meta.counts.national.toLocaleString('en-IN')})</option>
              <option value="state">State-protected (S- prefix, {monData.meta.counts.state.toLocaleString('en-IN')})</option>
            </select>
          </label>
          <label>
            <span>Search monument name</span>
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. fort, temple, caves"
            />
          </label>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Loading…' : 'Search Monuments'}
          </button>
        </form>

        {error && (
          <p role="alert" style={{ color: '#b91c1c', marginTop: 10 }}>
            {error}
          </p>
        )}
      </section>

      <section className="card">
        <h2>
          Monuments ({items.length} shown · {totalMatched.toLocaleString('en-IN')} matched in Wikidata P1371)
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Photo</th>
                <th>ASI ID</th>
                <th>Monument</th>
                <th>Type</th>
                <th>Location</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.asi_id}>
                  <td>
                    {m.image_url ? (
                      <img
                        src={m.image_url}
                        alt={m.name}
                        loading="lazy"
                        width="72"
                        height="54"
                        style={{ objectFit: 'cover', borderRadius: 4 }}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{m.asi_id}</td>
                  <td>
                    {m.wikipedia_url || m.wikidata_url ? (
                      <a href={m.wikipedia_url || m.wikidata_url} target="_blank" rel="noreferrer">
                        {m.name}
                      </a>
                    ) : (
                      m.name
                    )}
                  </td>
                  <td>
                    <StatusBadge status={m.protection_type} />
                  </td>
                  <td>{m.located_in || '—'}</td>
                  <td>{m.state}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hero-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={loading || offset === 0}
            onClick={() => loadPage(selectedState, selectedType, queryText, Math.max(0, offset - PAGE_LIMIT))}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={loading || offset + PAGE_LIMIT >= totalMatched}
            onClick={() => loadPage(selectedState, selectedType, queryText, offset + PAGE_LIMIT)}
          >
            Next
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Use this as an API</h2>
        <p>Filter Wikidata P1371 monument records by state, protection type, or coordinates over keyless JSON.</p>
        <CodeSnippet code={`curl -s "${origin}/v1/monuments?state=Karnataka&type=national&limit=20"`} />
        <p>
          <Link to="/docs">Read /v1/monuments documentation</Link>
        </p>
      </section>
    </div>
  );
}
