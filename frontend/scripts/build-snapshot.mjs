import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA_DIR = join(ROOT, 'data');
const OUT_FILE = join(ROOT, 'frontend', 'src', 'generated', 'snapshot.json');

function loadJson(name) {
  return JSON.parse(readFileSync(join(DATA_DIR, name), 'utf8'));
}

const meta = loadJson('meta.json');
const monuments = loadJson('monuments.json');
const states = loadJson('states.json');

const pinnedIds = ['S-BR-2', 'N-AP-1', 'S-MH-1'];
const seen = new Set();
const sample = [];

for (const id of pinnedIds) {
  const hit = monuments.find((m) => m.asi_id === id);
  if (hit && !seen.has(hit.asi_id)) {
    seen.add(hit.asi_id);
    sample.push(hit);
  }
}

for (const m of monuments) {
  if (sample.length >= 30) break;
  if (m.coordinates && !seen.has(m.asi_id)) {
    seen.add(m.asi_id);
    sample.push(m);
  }
}

const snapshot = {
  meta,
  states,
  monuments: sample,
};

mkdirSync(dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`Wrote ${OUT_FILE} (${snapshot.monuments.length} monuments, ${states.length} states).`);
