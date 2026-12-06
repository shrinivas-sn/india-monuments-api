"use strict";

const https = require("node:https");
const { parseBinding } = require("./parse.js");

const SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";
const REPO_URL = "https://github.com/shrinivas-sn/india-monuments-api";
const USER_AGENT = `india-monuments-api/0.1 (+${REPO_URL})`;
const RETRY_CODES = new Set([429, 502, 503]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function httpsGetJson(url, headers, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers, family: 4, timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        resolve({ status: res.statusCode, body });
      });
    });
    req.on("timeout", () => req.destroy(new Error(`Request timeout after ${timeoutMs}ms`)));
    req.on("error", reject);
  });
}

async function fetchSparql(query, retries = 3, gapMs = 30000) {
  const url = `${SPARQL_ENDPOINT}?${new URLSearchParams({ format: "json", query })}`;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const { status, body } = await httpsGetJson(url, {
        "User-Agent": USER_AGENT,
        Accept: "application/sparql-results+json",
      });
      if (status >= 200 && status < 300) return JSON.parse(body);
      if (!RETRY_CODES.has(status) || attempt === retries) {
        throw new Error(`Wikidata SPARQL failed with HTTP ${status}`);
      }
      console.warn(`[retry ${attempt}/${retries}] HTTP ${status}; waiting ${gapMs / 1000}s...`);
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`[retry ${attempt}/${retries}] ${err.message}; waiting ${gapMs / 1000}s...`);
    }
    await sleep(gapMs);
  }
}

function prefixBaseQuery(prefixChar) {
  return `SELECT ?item ?itemLabel ?asiId ?coord ?locatedIn ?locatedInLabel ?image ?article WHERE {
  ?item wdt:P1371 ?asiId .
  FILTER(STRSTARTS(?asiId, "${prefixChar}"))
  OPTIONAL { ?item wdt:P625 ?coord . }
  OPTIONAL { ?item wdt:P131 ?locatedIn . }
  OPTIONAL { ?item wdt:P18 ?image . }
  OPTIONAL {
    ?article schema:about ?item ;
             schema:isPartOf <https://en.wikipedia.org/> .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
}`;
}

async function fetchLocationStates(locatedInQids) {
  const stateByLoc = new Map();
  const batchSize = 150;
  for (let i = 0; i < locatedInQids.length; i += batchSize) {
    const vals = locatedInQids.slice(i, i + batchSize).map((q) => `wd:${q}`).join(" ");
    const q = `SELECT DISTINCT ?loc ?state ?stateLabel WHERE {
  VALUES ?loc { ${vals} }
  ?loc wdt:P131* ?state .
  VALUES ?st { wd:Q12443800 wd:Q131541 wd:Q467745 }
  ?state wdt:P31 ?st .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
}`;
    const res = await fetchSparql(q, 3, 30000);
    for (const b of res.results.bindings) {
      const locQid = b.loc.value.split("/").pop();
      if (!stateByLoc.has(locQid)) {
        stateByLoc.set(locQid, {
          state_qid: b.state.value.split("/").pop(),
          state: b.stateLabel ? b.stateLabel.value : null,
        });
      }
    }
  }
  return stateByLoc;
}

async function run({ dryRun = false } = {}) {
  console.log("[run] querying N-prefixed ASI monuments...");
  const nRes = await fetchSparql(prefixBaseQuery("N"), 3, 30000);
  console.log(`[run] N bindings=${nRes.results.bindings.length}; querying S-prefixed...`);
  const sRes = await fetchSparql(prefixBaseQuery("S"), 3, 30000);
  console.log(`[run] S bindings=${sRes.results.bindings.length}; resolving states...`);
  const rawBindings = [...nRes.results.bindings, ...sRes.results.bindings];

  const byAsi = new Map();
  let unknownCount = 0;
  for (const b of rawBindings) {
    const row = parseBinding(b);
    if (!row.asi_id) continue;
    if (row.protection_type === "unknown") unknownCount += 1;
    if (!byAsi.has(row.asi_id)) byAsi.set(row.asi_id, row);
  }

  const items = [...byAsi.values()];
  const locQids = [...new Set(items.map((x) => x.located_in_qid).filter(Boolean))];
  const stateMap = await fetchLocationStates(locQids);
  for (const item of items) {
    if (!item.state && item.located_in_qid && stateMap.has(item.located_in_qid)) {
      const resolved = stateMap.get(item.located_in_qid);
      item.state_qid = resolved.state_qid;
      item.state = resolved.state;
    }
  }

  const national = items.filter((r) => r.protection_type === "national").length;
  const state = items.filter((r) => r.protection_type === "state").length;
  const withCoordinates = items.filter((r) => r.coordinates !== null).length;
  const withState = items.filter((r) => r.state !== null).length;
  console.log(
    `mode=split-N-S raw_bindings=${rawBindings.length} items=${items.length} national=${national} state=${state} unknown=${unknownCount} with_coordinates=${withCoordinates} with_state=${withState}`
  );
  if (!dryRun) {
    // Full persistence implemented in Task 5.4 after design approval.
  }
  return { mode: "split-N-S", items, national, state, unknownCount, withCoordinates, withState };
}

if (require.main === module) {
  const dryRun = process.argv.includes("--dry-run");
  run({ dryRun }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { run, fetchSparql, prefixBaseQuery, fetchLocationStates };
