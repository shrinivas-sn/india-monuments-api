import React, { useEffect, useRef, useState } from 'react';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const SOURCE_MONUMENTS = 'monuments';
const SOURCE_SELECTED = 'monument-selected';
const LAYER_HALO = 'monument-halo';
const LAYER_DOT = 'monument-dot';
const LAYER_SELECTED = 'monument-selected-ring';
const INDIA_BOUNDS = [
  [68.1, 6.7],
  [97.4, 35.5],
];

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

function safeHref(url) {
  return /^https?:\/\//i.test(String(url || '')) ? String(url) : '';
}

function monumentsToGeoJson(monuments) {
  return {
    type: 'FeatureCollection',
    features: (monuments || [])
      .filter((m) => m.coordinates && Number.isFinite(m.coordinates.lat) && Number.isFinite(m.coordinates.lon))
      .map((m) => ({
        type: 'Feature',
        properties: {
          asi_id: m.asi_id,
          name: m.name || m.asi_id,
          protection_type: m.protection_type || 'state',
          located_in: m.located_in || '',
          state: m.state || '',
          wikidata_url: m.wikidata_url || '',
          wikipedia_url: m.wikipedia_url || '',
          distance_km: typeof m.distance_km === 'number' ? m.distance_km : null,
          lat: m.coordinates.lat,
          lon: m.coordinates.lon,
        },
        geometry: {
          type: 'Point',
          coordinates: [m.coordinates.lon, m.coordinates.lat],
        },
      })),
  };
}

function popupHtml(props) {
  const wd = safeHref(props.wikidata_url);
  const wp = safeHref(props.wikipedia_url);
  const loc = [props.located_in, props.state].filter(Boolean).join(', ');
  const dist = typeof props.distance_km === 'number' ? `${props.distance_km} km away` : '';

  return `
    <div style="font-family:system-ui,sans-serif;padding:8px 10px;min-width:210px;max-width:260px;">
      <div style="font-size:11px;font-family:monospace;color:#7c2d12;font-weight:700;">${escapeHtml(props.asi_id)} · ${escapeHtml(props.protection_type)}</div>
      <div style="font-size:14px;font-weight:700;color:#1c1917;margin-top:2px;">${escapeHtml(props.name)}</div>
      ${loc ? `<div style="font-size:12px;color:#57534e;margin-top:2px;">${escapeHtml(loc)}</div>` : ''}
      ${dist ? `<div style="font-size:12px;color:#1c1917;font-weight:600;margin-top:4px;">${escapeHtml(dist)}</div>` : ''}
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;font-size:12px;">
        ${wd ? `<a href="${escapeHtml(wd)}" target="_blank" rel="noopener noreferrer" style="color:#9a3412;font-weight:600;">Wikidata</a>` : ''}
        ${wp ? `<a href="${escapeHtml(wp)}" target="_blank" rel="noopener noreferrer" style="color:#1e3a5f;font-weight:600;">Wikipedia</a>` : ''}
      </div>
    </div>`;
}

export default function MonumentMap({ monuments = [], selectedAsiId, onSelectMonument }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const libRef = useRef(null);
  const popupRef = useRef(null);
  const monumentsRef = useRef(monuments);
  const onSelectRef = useRef(onSelectMonument);
  const openPopupRef = useRef(null);
  const [status, setStatus] = useState('loading');

  monumentsRef.current = monuments;
  onSelectRef.current = onSelectMonument;

  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (typeof window === 'undefined' || !containerRef.current) return;
      let maplibregl;
      try {
        maplibregl = (await import('maplibre-gl')).default;
      } catch {
        if (!cancelled) setStatus('unavailable');
        return;
      }
      if (cancelled || !containerRef.current) return;

      let map;
      try {
        map = new maplibregl.Map({
          container: containerRef.current,
          style: STYLE_URL,
          bounds: INDIA_BOUNDS,
          fitBoundsOptions: { padding: 24 },
          attributionControl: { compact: true },
        });
      } catch {
        if (!cancelled) setStatus('unavailable');
        return;
      }

      mapRef.current = map;
      libRef.current = maplibregl;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      map.on('load', () => {
        if (!cancelled) setStatus('ready');
      });
      map.on('error', () => {
        if (!cancelled && !map.loaded()) setStatus('unavailable');
      });
      map.on('click', LAYER_DOT, (event) => {
        const feature = event.features && event.features[0];
        if (feature) {
          const id = String(feature.properties.asi_id);
          if (onSelectRef.current) onSelectRef.current(id);
          if (openPopupRef.current) openPopupRef.current(id);
        }
      });
      map.on('mouseenter', LAYER_DOT, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', LAYER_DOT, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    init();

    return () => {
      cancelled = true;
      if (popupRef.current) popupRef.current.remove();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== 'ready') return;

    const geojson = monumentsToGeoJson(monuments);

    if (!map.getSource(SOURCE_MONUMENTS)) {
      map.addSource(SOURCE_MONUMENTS, { type: 'geojson', data: geojson });
      map.addLayer({
        id: LAYER_HALO,
        type: 'circle',
        source: SOURCE_MONUMENTS,
        paint: {
          'circle-radius': 10,
          'circle-color': '#9a3412',
          'circle-opacity': 0.14,
        },
      });
      map.addLayer({
        id: LAYER_DOT,
        type: 'circle',
        source: SOURCE_MONUMENTS,
        paint: {
          'circle-radius': 6,
          'circle-color': ['case', ['==', ['get', 'protection_type'], 'national'], '#9a3412', '#1e3a5f'],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#ffffff',
        },
      });
    } else {
      map.getSource(SOURCE_MONUMENTS).setData(geojson);
    }

    if (!map.getSource(SOURCE_SELECTED)) {
      map.addSource(SOURCE_SELECTED, { type: 'geojson', data: monumentsToGeoJson([]) });
      map.addLayer({
        id: LAYER_SELECTED,
        type: 'circle',
        source: SOURCE_SELECTED,
        paint: {
          'circle-radius': 12,
          'circle-color': 'transparent',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#1c1917',
        },
      });
    }

    if (geojson.features.length === 1) {
      const [lon, lat] = geojson.features[0].geometry.coordinates;
      map.easeTo({ center: [lon, lat], zoom: 11, duration: 200 });
    } else if (geojson.features.length > 1) {
      let minLon = 180;
      let minLat = 90;
      let maxLon = -180;
      let maxLat = -90;
      for (const f of geojson.features) {
        const [lon, lat] = f.geometry.coordinates;
        if (lon < minLon) minLon = lon;
        if (lat < minLat) minLat = lat;
        if (lon > maxLon) maxLon = lon;
        if (lat > maxLat) maxLat = lat;
      }
      map.fitBounds(
        [
          [minLon, minLat],
          [maxLon, maxLat],
        ],
        { padding: 40, maxZoom: 12, duration: 200 },
      );
    }
  }, [monuments, status]);

  const openMonumentPopup = (asiId) => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || status !== 'ready') return;

    const hit = monumentsRef.current.find((m) => m.asi_id === asiId && m.coordinates);
    const selSrc = map.getSource(SOURCE_SELECTED);
    if (!hit || !selSrc) {
      if (selSrc) selSrc.setData(monumentsToGeoJson([]));
      if (popupRef.current) popupRef.current.remove();
      return;
    }

    selSrc.setData(monumentsToGeoJson([hit]));
    map.easeTo({ center: [hit.coordinates.lon, hit.coordinates.lat], duration: 250 });

    if (popupRef.current) popupRef.current.remove();
    popupRef.current = new lib.Popup({ closeButton: true, closeOnClick: false, offset: 12, focusAfterOpen: false })
      .setLngLat([hit.coordinates.lon, hit.coordinates.lat])
      .setHTML(popupHtml(monumentsToGeoJson([hit]).features[0].properties))
      .addTo(map);
  };
  openPopupRef.current = openMonumentPopup;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== 'ready') return;
    if (!selectedAsiId) {
      const selSrc = map.getSource(SOURCE_SELECTED);
      if (selSrc) selSrc.setData(monumentsToGeoJson([]));
      if (popupRef.current) popupRef.current.remove();
      return;
    }
    openMonumentPopup(selectedAsiId);
  }, [selectedAsiId, status]);

  return (
    <div className="map-shell">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive map of geocoded ASI monuments" />
      {status === 'loading' ? <div className="map-overlay">Loading OpenFreeMap vector tiles…</div> : null}
      {status === 'unavailable' ? (
        <div className="map-fallback">Map unavailable in this browser. The monument table below works normally.</div>
      ) : null}
    </div>
  );
}
