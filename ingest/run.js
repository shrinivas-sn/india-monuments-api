"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const https = require("node:https");
const path = require("node:path");
const { parseBinding } = require("./parse.js");

const SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";
const REPO_URL = "https://github.com/shrinivas-sn/india-monuments-api";
const USER_AGENT = `india-monuments-api/0.1 (+${REPO_URL})`;
const RETRY_CODES = new Set([429, 502, 503]);
const DATA_DIR = path.join(__dirname, "..", "data");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function httpsGetJson(url, headers, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers, family: 4, timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("timeout", () => req.destroy(new Error(`Request timeout after ${timeoutMs}ms`)));
    req.on("error", reject);
  });
}

async function fetchSparql(query, retries = 6, gapMs = 45000) {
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
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,hi" . }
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
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,hi" . }
}`;
    const res = await fetchSparql(q);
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

function qidNum(qid) {
  const m = /^Q(\d+)$/i.exec(String(qid || ""));
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

function assertCountWithinDropLimit(prevCount, nextCount) {
  if (prevCount > 0 && nextCount < prevCount * 0.9) {
    throw new Error(`Monument count drop > 10% (${prevCount} -> ${nextCount}); refusing write`);
  }
}

function buildDatasets(bindings, stateMap = new Map(), queryText = "", fetchedAt = new Date().toISOString()) {
  const byAsi = new Map();
  const duplicates = [];
  let unknownCount = 0;

  for (const b of bindings) {
    const row = parseBinding(b);
    if (!row.asi_id) continue;
    if (row.protection_type === "unknown") unknownCount += 1;

    if (!row.state && row.located_in_qid && stateMap.has(row.located_in_qid)) {
      const resolved = stateMap.get(row.located_in_qid);
      row.state_qid = resolved.state_qid;
      row.state = resolved.state;
    }

    if (!byAsi.has(row.asi_id)) {
      byAsi.set(row.asi_id, row);
    } else {
      const existing = byAsi.get(row.asi_id);
      if (row.qid === existing.qid) {
        if (!existing.coordinates && row.coordinates) existing.coordinates = row.coordinates;
        if (!existing.state && row.state) {
          existing.state = row.state;
          existing.state_qid = row.state_qid;
        }
        continue;
      }
      if (qidNum(row.qid) < qidNum(existing.qid)) {
        duplicates.push({ asi_id: row.asi_id, kept_qid: row.qid, dropped_qid: existing.qid });
        byAsi.set(row.asi_id, row);
      } else {
        duplicates.push({ asi_id: row.asi_id, kept_qid: existing.qid, dropped_qid: row.qid });
      }
    }
  }

  // Wikidata returns rows in no fixed order; sort so an unchanged refresh writes the same file.
  for (const d of duplicates) {
    const kept = byAsi.get(d.asi_id).qid;
    if (d.dropped_qid === kept) d.dropped_qid = d.kept_qid;
    d.kept_qid = kept;
  }
  duplicates.sort((a, b) => a.asi_id.localeCompare(b.asi_id) || qidNum(a.dropped_qid) - qidNum(b.dropped_qid));

  const items = [...byAsi.values()].sort((a, b) => a.asi_id.localeCompare(b.asi_id));
  for (const it of items) {
    // No label in any language: say so instead of showing a Wikidata id as the name.
    if (/^Q\d+$/.test(it.name || "")) it.name = `Unnamed site (${it.asi_id})`;
  }
  const stateBuckets = new Map();
  for (const it of items) {
    const key = it.state || "Unspecified";
    if (!stateBuckets.has(key)) stateBuckets.set(key, { state: key, state_qid: it.state_qid || null, total: 0, national: 0, state_protected: 0, with_coordinates: 0 });
    const bucket = stateBuckets.get(key);
    bucket.total += 1;
    if (it.protection_type === "national") bucket.national += 1;
    else if (it.protection_type === "state") bucket.state_protected += 1;
    if (it.coordinates) bucket.with_coordinates += 1;
  }
  const states = [...stateBuckets.values()].sort((a, b) => b.total - a.total || a.state.localeCompare(b.state));
  const national = items.filter((r) => r.protection_type === "national").length;
  const state = items.filter((r) => r.protection_type === "state").length;
  const withCoordinates = items.filter((r) => r.coordinates !== null).length;

  return {
    items,
    duplicates,
    states,
    meta: {
      source: "Wikidata (ASI Monument ID, property P1371)",
      attribution: "Data: Wikidata (CC0), ASI Monument ID P1371. Not the official ASI list.",
      source_url: "https://www.wikidata.org/wiki/Property:P1371",
      fetched_at: fetchedAt,
      query_hash: crypto.createHash("sha256").update(queryText).digest("hex").slice(0, 16),
      counts: {
        items: items.length,
        national,
        state,
        unknown: unknownCount,
        with_coordinates: withCoordinates,
        with_state: items.filter((r) => r.state !== null).length,
        duplicates: duplicates.length,
        states: states.length,
      },
    },
  };
}

/** True when every data file already holds this content, so a refresh with no news leaves no commit. */
function isUnchanged(outDir, files) {
  return Object.entries(files).every(([name, text]) => {
    const p = path.join(outDir, name);
    return fs.existsSync(p) && fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n") === text;
  });
}

async function run({ dryRun = false, outDir = DATA_DIR } = {}) {
  const queryPath = path.join(__dirname, "query.sparql");
  const queryText = fs.existsSync(queryPath) ? fs.readFileSync(queryPath, "utf8") : "";
  const nRes = await fetchSparql(prefixBaseQuery("N"));
  const sRes = await fetchSparql(prefixBaseQuery("S"));
  const rawBindings = [...nRes.results.bindings, ...sRes.results.bindings];

  const locQids = [...new Set(rawBindings.map((b) => parseBinding(b).located_in_qid).filter(Boolean))];
  const stateMap = await fetchLocationStates(locQids);
  const next = buildDatasets(rawBindings, stateMap, queryText);

  console.log(
    `items=${next.meta.counts.items} national=${next.meta.counts.national} state=${next.meta.counts.state} unknown=${next.meta.counts.unknown} with_coordinates=${next.meta.counts.with_coordinates} duplicates=${next.meta.counts.duplicates}`
  );
  if (dryRun) return next;

  const metaPath = path.join(outDir, "meta.json");
  if (fs.existsSync(metaPath)) {
    const prev = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    assertCountWithinDropLimit(prev.counts?.items || 0, next.items.length);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const files = {
    "monuments.json": `${JSON.stringify(next.items)}\n`,
    "states.json": `${JSON.stringify(next.states, null, 2)}\n`,
    "duplicates.json": `${JSON.stringify(next.duplicates, null, 2)}\n`,
  };
  if (fs.existsSync(metaPath) && isUnchanged(outDir, files)) {
    next.meta.fetched_at = JSON.parse(fs.readFileSync(metaPath, "utf8")).fetched_at;
  }
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(outDir, name), text);
  fs.writeFileSync(metaPath, `${JSON.stringify(next.meta, null, 2)}\n`);
  return next;
}

if (require.main === module) {
  const dryRun = process.argv.includes("--dry-run");
  run({ dryRun }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { run, isUnchanged, buildDatasets, assertCountWithinDropLimit, fetchSparql, prefixBaseQuery, fetchLocationStates };
