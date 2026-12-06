import React from 'react';
import CodeSnippet from '../components/CodeSnippet';
import { API_ENDPOINTS } from '../content/apiReference';
import { useSiteOrigin } from '../lib/site';

export default function DocsPage() {
  const origin = useSiteOrigin();

  return (
    <div className="page-stack">
      <section className="card">
        <h1>API Documentation</h1>
        <p className="hero-lead">
          All endpoints live under <code>/v1</code>, require no API key, return <code>Access-Control-Allow-Origin: *</code>, and enforce 100 requests per 15 minutes per IP.
        </p>
        <p className="section-sub">
          Machine-readable specs: <a href="/openapi.json">openapi.json</a> · <a href="/llms.txt">llms.txt</a> · <a href="/llms-full.txt">llms-full.txt</a>
        </p>
      </section>

      <section className="card">
        <h2>Endpoints</h2>
        {API_ENDPOINTS.map((ep) => (
          <article key={ep.path} className="doc-endpoint">
            <h3>
              <code>{`${ep.method} ${ep.path}`}</code>
            </h3>
            <p>{ep.summary}</p>
            <p className="mono">{`Params: ${ep.query}`}</p>
            <CodeSnippet language="bash" code={`curl -s "${origin}${ep.example}"`} />
          </article>
        ))}
      </section>
    </div>
  );
}
