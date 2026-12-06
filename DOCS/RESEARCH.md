# Candidate: ASI Centrally Protected Monuments Directory API

Date: 2026-10-22
Researched by: api-idea-scout (discovery mode). Area: culture and heritage.
Gathering by haiku-helper; the PDF, the total and the terms were re-checked by hand (**verified**).

## Idea

A keyless API listing the 3,698 monuments and sites protected by the Archaeological Survey of India, by state, ASI circle and district, for travel, heritage and education apps.

## Gates

- dedupe-gate: `proceed` (none 0.95; nearest is protected-areas at 0.05, a wildlife dataset).
- prescreen-gate: `ask-user`, criteria 1, 2, 5 unsure.

## Data source

`https://asi.nic.in/pdf/CPM_List.pdf` (**verified**): 142 pages, PDF created 8 Apr 2025, **has a text layer**, columns Sl.No, Name of the Monument/Site, Locality, District, grouped under a
State (Circle) heading. Page 1-2 totals: 3,698 (**verified**). No coordinates, no notification number, no date on the pages. The sitemap's older file `CPM List 2024_(3698).pdf` returns 404.

## Real records (research step 6) (**verified**, page 4, `pdftotext -layout`)

| Sl.No | Name | Locality | District | State (Circle) |
|---|---|---|---|---|
| 1 | Hill Fort and buildings therein and the fortifications at the foot of the hill | Gooty | Anantapuramu | Andhra Pradesh (Amaravati) |
| 2 | Madhavaraya temple (Old Vishnu temple) | Gorantla | Anantapuramu | Andhra Pradesh (Amaravati) |
| 3 | Outer wall of the Mahalakshmi temple | Goripalli | Anantapuramu | Andhra Pradesh (Amaravati) |

## License findings (criterion 1)

Both **verified** on the live pages:
- `https://asi.nic.in/pages/Copyright-Policy/`: "This contents of this website may not be reproduced partially or fully, without due permission from Archaeological Survey of India, Govt. of India. If referred to as a part of another publication, the source must be appropriately acknowledged."
- `https://asi.nic.in/pages/Term-&-Conditions/`: "Material featured on this website may be reproduced free of charge after taking proper permission by sending a mail to us."

Permission by email is required; no open licence is stated. Criterion 1: **unconfirmed** (obtainable, not obtained).

## Duplication check (criterion 2)

- Wikidata has property P1371 "ASI Monument ID" with **7,688 items, 4,434 of them with coordinates** (**verified**, SPARQL, CC0). Keyless and free, but not an ASI-structured REST API with circle and district.
- OpenCity publishes a Delhi-only ASI monuments set (public domain, KML, 2024, per snippet). Dataful shows state-wise counts only. data.gov.in: no centrally protected monument list found.
- public-apis README (2026-10-22): zero monument or heritage hits. No matching PR.
Criterion 2: **unconfirmed** (Wikidata covers the use case for developers who can write SPARQL).

## Update cadence (criterion 3)

The list changes when monuments are added or declassified: the file is dated Apr 2025 and an earlier 2024 file existed. No schedule. Criterion 3: **unconfirmed.**

## Scope sketch (criterion 4)

`/v1/monuments?state=&circle=&district=&q=`, `/v1/monuments/{id}`, `/v1/circles`, `/v1/states`, `/v1/meta`; 3,698 rows. Within calendar-api scale. The extracted text keeps wrapped names across lines,
which a column-aware parser handles. Criterion 4: **pass.**

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source and redistribution | unconfirmed (permission by email) |
| 2 | Not already well-served | unconfirmed (Wikidata) |
| 3 | Sane update cadence | unconfirmed |
| 4 | Buildable v1 scope | pass |
| 5 | Awesome-list fit | pass |

## Verdict: caution

Cleanest data of the batch, but not clearly redistributable and Wikidata already offers coordinates. It becomes a `go` if ASI replies in writing allowing reuse and the project adds value Wikidata lacks
(circle, district and the official name, joined to Wikidata coordinates where the IDs match).

---

## Final verdict 2026-10-22: no-go

ASI requires permission by email for reproduction; the open data.gov.in copy holds only state-wise counts (33 rows), and Wikidata already carries 7,688 monuments with ASI IDs, 4,434 with coordinates, under CC0.

Criterion 1 is not met on the ingestion path, so the status is rejected under the scout rules. The facts above stay as the record of what would have to change.

## Re-check 05/12/2026 — Wikidata ingestion path

Moved back from Rejected (criterion 1 was unconfirmed, not failed). New ingestion path: **Wikidata only** (not asi.nic.in), so ASI's email-permission rule does not apply.

- Licence (on the ingestion path): Wikidata:Copyright, verbatim: "All structured data from the main, Property, Lexeme, and EntitySchema namespaces is available under the Creative Commons CC0 License" — https://www.wikidata.org/wiki/Wikidata:Copyright (fetched via API 05/12/2026). **pass**
- Size (SPARQL, https://query.wikidata.org/sparql, 05/12/2026): items with P1371 "ASI Monument ID" = 7,834. By prefix: `N` (national) 3,959 (2,863 with coordinates); `S` (state-protected) 3,880 (1,626 with coordinates).
- 3 real records (SPARQL, `LIMIT 3 OFFSET 2500`):
  - Q97119157 "Ara House, Maharaja College Compound", S-BR-1, Bhojpur district, no coordinates
  - Q97119158 "Fort of Daud Khan", S-BR-2, Aurangabad district, Point(84.393647222 25.036447222)
  - Q97119159 "Archaeological Site, Kheri, Shahkund", S-BR-3, Bhagalpur district, no coordinates
- Duplication: public-apis README has no monument/heritage/archaeology entry; `gh search repos "india monuments api"` → 0 results (05/12/2026). Wikidata SPARQL itself is keyless but is a query language, not a REST API with state/district/nearby filters. **pass (caveat: developers fluent in SPARQL can already get this)**
- Cadence: Wikidata is edited continuously; a weekly refresh is enough. **pass**
- Scope v1: `/v1/monuments?state=&district=&type=N|S&q=`, `/v1/monuments/:asiId`, `/v1/monuments/nearby?lat=&lon=&km=`, `/v1/states`, `/health`. **pass**
- Keyless fit: SPARQL is public and keyless; serve committed JSON. **pass**
- Limits to state on the portal: not the official ASI list; ~42% of items lack coordinates; names follow Wikidata, not ASI's notification text; attribution "Data: Wikidata (CC0), ASI Monument ID P1371".

Verdict 05/12/2026: **go** (Wikidata path; criterion 2 caveat above).


## Re-check 05/12/2026 — competitor rules v2

Ingestion path under test: Wikidata (P1371), as in the previous re-check. Competitors are what already serves "monuments by state/district/nearby" over that data.

### Competitor search

| Source | Query | Result count | Note |
|---|---|---|---|
| public-apis README (raw, 05/12) | `monument`, `heritage` | 0 | |
| public-apis.io | not searched | n/a | raw README covers the list |
| Web search | "ASI protected monuments India API OR dataset JSON state district list" | 19 results | no JSON API; ASI PDF, Dataful state counts, Wikipedia lists, DataMeet thread |
| Official API | `asi.nic.in`; api.data.gov.in | no API found in search; not called | |
| GitHub repos | `india monuments api` | 0 | |
| GitHub repos | `asi monuments` | 8 | prachatos/asi-wikidata (2018), answerquest/asi-monuments-xml2csv (2018) |
| GitHub repos | `wikidata india monuments` | 2 | HeritageTrail-India (app, 30/10/2026) |
| GitHub MCP | `india monuments mcp` | 0 | |
| npm | `india monuments` | 2,169 (loose) | |
| npm | `asi monuments` | 314 (loose) | none India-ASI specific checked |
| Hugging Face datasets | `india monuments` | 0 | |
| Wikidata | SPARQL `P1371` count | 7,859 items (05/12/2026) | the key dataset competitor |
| PyPI, Kaggle, RapidAPI, Postman | not searched | not scriptable | |

### Competitor table

| Name | URL | Free/paid | Keyless/keyed | Last update | v1 coverage | How verified |
|---|---|---|---|---|---|---|
| Wikidata Query Service | https://query.wikidata.org/sparql | free, CC0 | keyless; query-timeout limits | continuous | about 40%: all the data, but no REST filters (`state`, `district`, `nearby`), no stable shape; coordinates on part of the items | curl 05/12/2026 |
| Dataful state counts | https://dataful.in/datasets/15655 | not checked | not checked | 2026 | state-wise counts only (under 20%) | search snippet only |
| ASI CPM list PDF | https://asi.nic.in/pdf/CPM_List.pdf | permission needed | file | 04/2025 | list, no coordinates | earlier note |

Verification (curl 05/12/2026): `GET https://query.wikidata.org/sparql?format=json&query=SELECT (COUNT(*) AS ?n) WHERE {?s wdt:P1371 ?id}` -> HTTP 200, `"value" : "7859"`. No hosted REST API over this data was found in any source above.

## Demand

none found for a hosted monuments API. Weak adjacent signals only: DataMeet thread "Location of all protected heritage monuments in India" (https://groups.google.com/g/datameet/c/H9o4qMT1H9o, date not read); the 2018 GitHub repos above show past interest, none recent.

## Differentiator

Gap: dataset and query language only, no hosted REST API (valid per step 7: library or dataset only, no hosted API). Nothing found that fills it. No demand signal confirmed.

Criterion 2 re-score: **unconfirmed** (gap exists, no demand signal; no hosted competitor found). The 05/12 `go` rested on "pass" for criterion 2; under v2 rules that is `unconfirmed`, so the verdict is at most `caution`.
