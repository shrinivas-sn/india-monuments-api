'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ATTRIBUTION = 'Data: Wikidata (CC0), ASI Monument ID P1371. Not the official ASI list.';
const SOURCE_NAME = 'Wikidata (ASI Monument ID, property P1371)';
const SOURCE_URL = 'https://www.wikidata.org/wiki/Property:P1371';
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const MAX_QUERY_LEN = 120;
const VALID_TYPES = new Set(['national', 'state']);
const EARTH_RADIUS_KM = 6371;

class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(dir, name) {
  return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
}

function normFold(text) {
  return String(text || '').normalize('NFKC').toLowerCase();
}

function rejectBracketedKeys(query) {
  for (const key of Object.keys(query || {})) {
    if (key.includes('[') || key.includes(']')) {
      throw new ApiError(400, 'INVALID_PARAM', 'Nested or array query parameters are not supported.');
    }
  }
}

function cleanStringParam(raw, name) {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be a string.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > MAX_QUERY_LEN) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' exceeds ${MAX_QUERY_LEN} characters.`);
  }
  return trimmed;
}

function parseIntRange(raw, name, defaultVal, minVal, maxVal) {
  if (raw === undefined || raw === '') return defaultVal;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be an integer between ${minVal} and ${maxVal}.`);
  }
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n < minVal || n > maxVal) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be an integer between ${minVal} and ${maxVal}.`);
  }
  return n;
}

function parseFloatParam(raw, name, minVal, maxVal, { required = false, defaultVal = undefined } = {}) {
  if (raw === undefined || raw === null || raw === '') {
    if (required) {
      throw new ApiError(400, 'MISSING_PARAM', `'${name}' query parameter is required.`);
    }
    return defaultVal;
  }
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be a valid number.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    if (required) {
      throw new ApiError(400, 'MISSING_PARAM', `'${name}' query parameter is required.`);
    }
    return defaultVal;
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be a finite number between ${minVal} and ${maxVal}.`);
  }
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < minVal || n > maxVal) {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be between ${minVal} and ${maxVal}.`);
  }
  return n;
}

/** CONVENTIONS: an unknown enum-like value is a 404 that lists the valid values. */
function unknownValue(name, value, valid) {
  return new ApiError(404, `UNKNOWN_${name.toUpperCase()}`, `Unknown ${name} '${String(value).slice(0, 64)}'. Valid values: ${valid.join(', ')}.`, {
    valid_values: valid,
  });
}

function parseTypeParam(raw) {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', "'type' must be one of: national, state.");
  }
  const low = raw.trim().toLowerCase();
  if (!low) return undefined;
  if (!VALID_TYPES.has(low)) {
    throw unknownValue('type', low, ['national', 'state']);
  }
  return low;
}

function parseBooleanParam(raw, name) {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be true or false.`);
  }
  const low = raw.trim().toLowerCase();
  if (!low) return undefined;
  if (low === 'true') return true;
  if (low === 'false') return false;
  throw new ApiError(400, 'INVALID_PARAM', `'${name}' must be 'true' or 'false'.`);
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createMonumentsService({ dataDir = DEFAULT_DATA_DIR } = {}) {
  const monuments = readJson(dataDir, 'monuments.json');
  const states = readJson(dataDir, 'states.json');
  const meta = readJson(dataDir, 'meta.json');

  const byAsiId = new Map(monuments.map((m) => [String(m.asi_id || '').toLowerCase(), m]));

  const indexed = monuments.map((m) => ({
    raw: m,
    stateFold: normFold(m.state || ''),
    districtFold: normFold(m.located_in || ''),
    type: String(m.protection_type || '').toLowerCase(),
    hasCoords: Boolean(m.coordinates && Number.isFinite(m.coordinates.lat) && Number.isFinite(m.coordinates.lon)),
    searchHay: normFold(`${m.asi_id || ''} ${m.qid || ''} ${m.name || ''} ${m.located_in || ''} ${m.state || ''}`),
  }));

  const mappable = monuments.filter(
    (m) => m.coordinates && Number.isFinite(m.coordinates.lat) && Number.isFinite(m.coordinates.lon),
  );

  function getMonuments(query = {}) {
    rejectBracketedKeys(query);
    const state = cleanStringParam(query.state, 'state');
    const district = cleanStringParam(query.district, 'district');
    const type = parseTypeParam(query.type);
    const q = cleanStringParam(query.q, 'q');
    const hasCoordinates = parseBooleanParam(query.has_coordinates, 'has_coordinates');
    const limit = parseIntRange(query.limit, 'limit', 20, 1, 100);
    const offset = parseIntRange(query.offset, 'offset', 0, 0, 10000);

    const stateFold = state ? normFold(state) : null;
    const districtFold = district ? normFold(district) : null;
    const stateNames = states.map((s) => s.state);
    if (stateFold && !stateNames.some((s) => normFold(s).includes(stateFold))) throw unknownValue('state', state, stateNames);
    const qFold = q ? normFold(q) : null;

    const matched = [];
    for (const entry of indexed) {
      if (stateFold && !entry.stateFold.includes(stateFold)) continue;
      if (districtFold && !entry.districtFold.includes(districtFold)) continue;
      if (type && entry.type !== type) continue;
      if (hasCoordinates !== undefined && entry.hasCoords !== hasCoordinates) continue;
      if (qFold && !entry.searchHay.includes(qFold)) continue;
      matched.push(entry.raw);
    }

    return {
      items: matched.slice(offset, offset + limit),
      totalMatched: matched.length,
      filters: {
        state: state ?? null,
        district: district ?? null,
        type: type ?? null,
        q: q ?? null,
        has_coordinates: hasCoordinates ?? null,
        limit,
        offset,
      },
    };
  }

  function getNearby(query = {}) {
    rejectBracketedKeys(query);
    const lat = parseFloatParam(query.lat, 'lat', -90, 90, { required: true });
    const lon = parseFloatParam(query.lon, 'lon', -180, 180, { required: true });
    const km = parseFloatParam(query.km, 'km', 0.01, 50, { defaultVal: 10 });
    const limit = parseIntRange(query.limit, 'limit', 20, 1, 100);

    const hits = [];
    for (const m of mappable) {
      const dist = haversineKm(lat, lon, m.coordinates.lat, m.coordinates.lon);
      if (dist <= km) {
        hits.push({ rawDist: dist, item: { ...m, distance_km: Number(dist.toFixed(3)) } });
      }
    }
    hits.sort((a, b) => a.rawDist - b.rawDist || a.item.asi_id.localeCompare(b.item.asi_id));

    return {
      items: hits.slice(0, limit).map((h) => h.item),
      totalMatched: hits.length,
      filters: { lat, lon, km, limit },
    };
  }

  function getMonumentById(asiId) {
    const clean = cleanStringParam(asiId, 'asiId');
    if (!clean) {
      throw new ApiError(400, 'INVALID_PARAM', 'ASI monument ID is required.');
    }
    const hit = byAsiId.get(clean.toLowerCase());
    if (!hit) {
      throw new ApiError(404, 'NOT_FOUND', `Monument '${clean.slice(0, 32)}' not found.`);
    }
    return hit;
  }

  function getStates() {
    return states;
  }

  function getMeta() {
    return {
      ...meta,
      storage_mode: 'committed-json',
      disclaimer: 'Wikidata P1371 copy (CC0). Not the official ASI notification list.',
    };
  }

  return {
    getMonuments,
    getNearby,
    getMonumentById,
    getStates,
    getMeta,
    attribution: ATTRIBUTION,
    sourceName: SOURCE_NAME,
    sourceUrl: SOURCE_URL,
  };
}

module.exports = {
  ApiError,
  ATTRIBUTION,
  SOURCE_NAME,
  SOURCE_URL,
  createMonumentsService,
};
