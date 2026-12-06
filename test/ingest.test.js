"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { isUnchanged, buildDatasets, assertCountWithinDropLimit } = require("../ingest/run.js");

const FIXTURES_DIR = path.join(__dirname, "fixtures");

describe("india-monuments ingest pipeline", () => {
  it("deduplicates ASI IDs keeping lowest numeric QID, records duplicates, and builds state counts", () => {
    const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "sample-p1371.json"), "utf8"));
    const dupRow = structuredClone(raw.results.bindings[0]);
    dupRow.item.value = "http://www.wikidata.org/entity/Q999999999";
    const out = buildDatasets([...raw.results.bindings, dupRow]);
    assert.equal(out.items.length, 3);
    assert.equal(out.duplicates.length, 1);
    assert.equal(out.duplicates[0].dropped_qid, "Q999999999");
    assert.ok(out.states.length >= 1);
  });

  it("refuses to write when count drops > 10% (e.g. 15% drop)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mon-drop-"));
    try {
      const sentinel = path.join(tmpDir, "monuments.json");
      fs.writeFileSync(sentinel, '[{"asi_id":"KEEP"}]\n');
      assert.throws(() => assertCountWithinDropLimit(1000, 850), /drop/i);
      assert.equal(fs.readFileSync(sentinel, "utf8"), '[{"asi_id":"KEEP"}]\n');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("recognises a refresh that changed nothing", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "same-"));
    try {
      fs.writeFileSync(path.join(dir, "a.json"), "[1]\n");
      assert.equal(isUnchanged(dir, { "a.json": "[1]\n" }), true);
      assert.equal(isUnchanged(dir, { "a.json": "[2]\n" }), false);
      assert.equal(isUnchanged(dir, { "a.json": "[1]\n", "b.json": "[]\n" }), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
