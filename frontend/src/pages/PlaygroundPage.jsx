import React, { useEffect, useRef, useState } from 'react';
import CodeSnippet from '../components/CodeSnippet';
import CustomSelect from '../components/CustomSelect';
import JsonViewer from '../components/JsonViewer';
import snapshot from '../generated/snapshot.json';
import { useSiteOrigin } from '../lib/site';

const ENDPOINTS = [
  { value: '/v1/monuments', label: 'GET /v1/monuments' },
  { value: '/v1/monuments/nearby', label: 'GET /v1/monuments/nearby' },
  { value: '/v1/monuments/S-BR-2', label: 'GET /v1/monuments/S-BR-2 (Fort of Daud Khan)' },
  { value: '/v1/monuments/N-AP-1', label: 'GET /v1/monuments/N-AP-1 (Gooty Fort)' },
  { value: '/v1/states', label: 'GET /v1/states' },
  { value: '/health', label: 'GET /health' },
];

export default function PlaygroundPage() {
  const origin = useSiteOrigin();
  const [endpoint, setEndpoint] = useState('/v1/monuments');
  const [qVal, setQVal] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [typeVal, setTypeVal] = useState('');
  const [latVal, setLatVal] = useState('25.036447222');
  const [lonVal, setLonVal] = useState('84.393647222');
  const [kmVal, setKmVal] = useState('5');
  const [limitVal, setLimitVal] = useState('5');
  const [statusCode, setStatusCode] = useState(null);
  const [responseBody, setResponseBody] = useState(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildPath() {
    const params = new URLSearchParams();
    if (endpoint === '/v1/monuments') {
      if (qVal.trim()) params.set('q', qVal.trim());
      if (stateVal) params.set('state', stateVal);
      if (typeVal) params.set('type', typeVal);
      if (limitVal.trim()) params.set('limit', limitVal.trim());
    } else if (endpoint === '/v1/monuments/nearby') {
      if (latVal.trim()) params.set('lat', latVal.trim());
      if (lonVal.trim()) params.set('lon', lonVal.trim());
      if (kmVal.trim()) params.set('km', kmVal.trim());
      if (limitVal.trim()) params.set('limit', limitVal.trim());
    } else {
      return endpoint;
    }
    const qs = params.toString();
    return qs ? `${endpoint}?${qs}` : endpoint;
  }

  const requestPath = buildPath();

  async function executeQuery(e) {
    e?.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    try {
      const res = await fetch(requestPath, { signal: ctrl.signal });
      setStatusCode(res.status);
      setResponseBody(await res.json());
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatusCode(null);
        setResponseBody({ success: false, error: { code: 'NETWORK_ERROR', message: err.message } });
      }
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Query Wikidata ASI Monument ID (P1371) records by state, protection type, ASI ID, or Haversine radius directly in your browser.
        </p>

        <form className="playground-form" onSubmit={executeQuery}>
          <CustomSelect
            id="pg-endpoint"
            label="Endpoint"
            value={endpoint}
            onChange={setEndpoint}
            options={ENDPOINTS}
            placeholder="Select endpoint"
          />

          {endpoint === '/v1/monuments' ? (
            <>
              <div className="field-group">
                <label htmlFor="pg-q">Search (q)</label>
                <input
                  id="pg-q"
                  type="text"
                  placeholder="e.g. Gooty Fort"
                  value={qVal}
                  onChange={(e) => setQVal(e.target.value)}
                />
              </div>
              <CustomSelect
                id="pg-state"
                label="State"
                value={stateVal}
                onChange={setStateVal}
                options={snapshot.states.map((s) => ({ value: s.state, label: s.state }))}
                placeholder="Any state"
              />
              <CustomSelect
                id="pg-type"
                label="Type"
                value={typeVal}
                onChange={setTypeVal}
                options={['national', 'state']}
                placeholder="Any type"
              />
              <div className="field-group">
                <label htmlFor="pg-limit">Limit</label>
                <input
                  id="pg-limit"
                  type="number"
                  min="1"
                  max="100"
                  value={limitVal}
                  onChange={(e) => setLimitVal(e.target.value)}
                />
              </div>
            </>
          ) : null}

          {endpoint === '/v1/monuments/nearby' ? (
            <>
              <div className="field-group">
                <label htmlFor="pg-lat">Latitude</label>
                <input id="pg-lat" type="text" value={latVal} onChange={(e) => setLatVal(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="pg-lon">Longitude</label>
                <input id="pg-lon" type="text" value={lonVal} onChange={(e) => setLonVal(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="pg-km">Radius (km, max 50)</label>
                <input id="pg-km" type="number" min="0.1" max="50" step="0.5" value={kmVal} onChange={(e) => setKmVal(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="pg-nearby-limit">Limit</label>
                <input
                  id="pg-nearby-limit"
                  type="number"
                  min="1"
                  max="100"
                  value={limitVal}
                  onChange={(e) => setLimitVal(e.target.value)}
                />
              </div>
            </>
          ) : null}

          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send Request'}
            </button>
          </div>
        </form>

        <CodeSnippet language="bash" code={`curl -s "${origin}${requestPath}"`} />

        {responseBody ? (
          <div className="response-panel" aria-live="polite">
            <div className="response-head">
              <strong>Response</strong>
              {statusCode ? <span className="mono">{`HTTP ${statusCode}`}</span> : null}
            </div>
            <JsonViewer data={responseBody} />
          </div>
        ) : (
          <p className="section-sub">Click Send Request to inspect the live JSON response.</p>
        )}
      </section>
    </div>
  );
}
