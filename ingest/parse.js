"use strict";

function extractQid(uri) {
  const m = /\/(Q\d+)$/.exec(String(uri || ""));
  return m ? m[1] : null;
}

function parsePoint(coordValue) {
  const m = /^Point\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)$/i.exec(String(coordValue || "").trim());
  if (!m) return null;
  return { lon: Number(m[1]), lat: Number(m[2]) };
}

function getProtectionType(asiId) {
  const prefix = String(asiId || "").trim().charAt(0).toUpperCase();
  if (prefix === "N") return "national";
  if (prefix === "S") return "state";
  return "unknown";
}

function parseBinding(b) {
  const val = (k) => (b && b[k] && b[k].value ? String(b[k].value) : null);
  const qid = extractQid(val("item"));
  const asiId = val("asiId");
  const imageUrl = val("image");
  const instanceLabels = val("instanceOfLabels")
    ? val("instanceOfLabels").split("|").map((s) => s.trim()).filter(Boolean)
    : [];

  return {
    asi_id: asiId,
    qid,
    name: val("itemLabel"),
    protection_type: getProtectionType(asiId),
    located_in_qid: extractQid(val("locatedIn")),
    located_in: val("locatedInLabel"),
    state_qid: extractQid(val("state")),
    state: val("stateLabel"),
    coordinates: parsePoint(val("coord")),
    instance_of: instanceLabels,
    image_filename: imageUrl ? decodeURIComponent(imageUrl.split("/").pop().split("?")[0]) : null,
    image_url: imageUrl,
    wikidata_url: qid ? `https://www.wikidata.org/wiki/${qid}` : null,
    wikipedia_url: val("article"),
    attribution: "Data: Wikidata (CC0), ASI Monument ID P1371. Not the official ASI list.",
  };
}

module.exports = { parseBinding, parsePoint, getProtectionType, extractQid };
