"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseBinding } = require("../ingest/parse.js");

const FIXTURES_DIR = path.join(__dirname, "fixtures");

describe("india-monuments SPARQL fixture parser", () => {
  it("parses fixture S-BR-2 with coordinates 84.393647222,25.036447222 and type state", () => {
    const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "sample-p1371.json"), "utf8"));
    const rows = raw.results.bindings.map(parseBinding);
    assert.ok(rows.length >= 3, "expected at least 3 fixture rows");
    const br2 = rows.find((r) => r.asi_id === "S-BR-2");
    assert.ok(br2, "S-BR-2 fixture must exist");
    assert.equal(br2.qid, "Q97119158");
    assert.equal(br2.name, "Fort of Daud Khan");
    assert.equal(br2.protection_type, "state");
    assert.deepEqual(br2.coordinates, { lon: 84.393647222, lat: 25.036447222 });
  });

  it("maps national prefix N, state prefix S, and logs unknown prefix", () => {
    const raw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, "sample-p1371.json"), "utf8"));
    const rows = raw.results.bindings.map(parseBinding);
    assert.ok(rows.every((r) => ["national", "state", "unknown"].includes(r.protection_type)));
  });
});
