# Decisions — India Protected Monuments API

## D-LIC — Licence and Duplication Gate (`research/asi-protected-monuments.md`, Re-checked 2026-12-06)

- **Decision:** **`go`** — Ingestion path is **Wikidata P1371** (`CC0-1.0` per `https://www.wikidata.org/wiki/Wikidata:Copyright`), NOT `asi.nic.in` (which requires email permission).
- **Live re-check (`2026-12-06`):** `SELECT (COUNT(*) AS ?n) WHERE { ?s wdt:P1371 ?id }` returned `7,859` items (threshold `>= 7,000` met). Zero hosted REST APIs found in `public-apis` README or `gh search repos "india monuments api"`.

## D-SPARQL — Query Split & State/UT Resolution (Task 5.2, 2026-12-06)

- **Timeout split:** Running the full transitive `wdt:P131*` path + `GROUP_CONCAT` across all `7,859` items in a single SPARQL request hits Wikidata's 60s server query timeout. `ingest/run.js` splits the base item fetch sequentially via IPv4 (`family: 4`) by `asiId` prefix (`STRSTARTS(?asiId, "N")` -> `4,116` bindings and `"S"` -> `3,949` bindings) and resolves states separately in batches of 150 distinct `locatedIn` QIDs. Verified live `--dry-run`: `items=7789 national=3913 state=3876 unknown=0 with_coordinates=4533 with_state=7785` (`-0.57%` vs `7,834`, within `±5%`; `99.95%` state resolution).
- **State/UT P31 resolution finding:** Testing live Wikidata ancestry (`wd:Q43086` Aurangabad district -> `wd:Q1165` Bihar; `wd:Q1191` Maharashtra; `wd:Q66743` Puducherry) proved Indian states use **`wd:Q12443800` (`state of India`)** (NOT `wd:Q131541`), while Union Territories use **`wd:Q467745` (`union territory of India`)**. `ingest/query.sparql` and `ingest/run.js` therefore query `VALUES ?st { wd:Q12443800 wd:Q131541 wd:Q467745 }` so both `Q12443800` and `Q467745` resolve cleanly.

## D-DESIGN — Endpoints, Storage & Portal (Task 5.3, 2026-12-06 — Awaiting Owner Input 6)

- **Approval state:** **Approved by owner (2026-12-06):** `"Approve both Phase 3 and Phase 5 designs"`. (`IDEA-LOG.md` moved to `design-approved`).

### Endpoints (`/v1`, CORS `*`, envelope `{ status, count, meta, data }`)

| Method & Path | Params | Behavior |
|---|---|---|
| `GET /health` | — | Health check |
| `GET /v1/monuments` | `state`, `district`, `type` (`national` \| `state`), `q`, `has_coordinates` (`true` \| `false`), `limit` (default `20`, max `100`), `offset` | Search & filter monuments (`400` on invalid `type` or `limit > 100`) |
| `GET /v1/monuments/nearby` | `lat`, `lon`, `km` (default `10`, max `50`) | Haversine search over monuments with coordinates (`400` on missing/invalid coords or `km > 50`) |
| `GET /v1/monuments/:asiId` | `:asiId` (e.g. `S-BR-2`) | Exact ASI Monument ID lookup (`404` if not found) |
| `GET /v1/states` | — | Monument counts per state/UT with `national` / `state` split |

### Storage, Attribution & Portal
- **Storage:** Committed JSON under `data/monuments.json` (~`7,800` rows, `< 10 MB`, per D5).
- **Required fields per record:** `wikidata_url`, `wikipedia_url` (when present), and `attribution`: `"Data: Wikidata (CC0), ASI Monument ID P1371. Not the official ASI list."`
- **Portal pages (`CONVENTIONS.md`):** `/`, `/docs`, `/playground`, `/guides`, `/status`, `/about`, plus an interactive map on `/` using the MapLibre + OpenFreeMap pattern from `api-projects/projects/ev-charging-stations-api/` (plotting monuments with coordinates only).
- **Owner sign-off:** Approved by owner on `2026-12-06` (`"Approve both Phase 3 and Phase 5 designs"`).

## D-AUDIT — Production Readiness & Non-Fixture Spot-Checks (2026-12-06)

- **Decision:** **`prod-audit-passed`**
- **Automated Verification (`SITE_URL=https://india-monuments-api.vercel.app`):**
  - `npm run verify` exited `0` (7 backend + ingest tests, SSR test, Vite client+SSR build with `maplibre-gl` code-split chunk + prerender of 7 routes + `404.html`, dist test, and `verify-seo` `0 errors, 0 warnings`).
  - `real-data-gate.js` returned `PASS (0 finding(s))`.
  - `manifest.js validate` exited `0`; `sync-identity.js --check` returned `OK 1 projects`.
- **Non-Fixture Side-by-Side Spot-Checks vs Live Wikidata (`Special:EntityData/<QID>.json`, fetched 2026-12-06):**
  1. `N-AP-1` (`Q15698570`): `Gooty Fort`, `protection_type: "national"`, `coordinates: { lat: 15.11358156, lon: 77.65030444 }` — exact match.
  2. `S-MH-1` (`Q97142727`): `Kharda Fort`, `protection_type: "state"`, `coordinates: { lat: 18.633055555, lon: 75.474722222 }` — exact match.
  3. `N-KA-B0` (`Q97440742`): `Basement of a Palace in Dannaika's enclosure`, `protection_type: "national"`, `coordinates: { lat: 15.31734734, lon: 76.46655002 }` — exact match.
- **8-Dimension Prod-Bug-Auditor & Security/Slop Summary:**
  - `/v1/monuments/nearby` registered before `/v1/monuments/:asiId`; strict regex + bounds validation on `lat` (`[-90, 90]`), `lon` (`[-180, 180]`), `km` (`[0.01, 50]`), `type`, `has_coordinates`, `limit`, and `offset`; XSS-escaped & URL-validated MapLibre popups (`MonumentMap.jsx`) dynamically imported client-side only; `HomePage` table aligned 1:1 with mapped items.
  - Scorecard: Security **Pass**, Error Handling & Resilience **Pass**, Observability **Pass**, Test Coverage & CI **Pass**, Scalability / Performance **Pass**, Deployment Hygiene **Pass**, Data Integrity **Pass**, Docs / Operability **Pass** (`0` open confirmed/plausible findings).
