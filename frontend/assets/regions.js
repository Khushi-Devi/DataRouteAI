/* ============================================================
   DATAROUTE AI — Region catalog + map projection
   ============================================================
   Source: data/regions.csv
   Coordinates: approximate city centers (lat, lon)
   Projection: Asia-centric bounding box → 1000×500 viewBox
   ============================================================ */

(function (window) {
  'use strict';

  /* ----------------------------------------------------------
     REGION CATALOG
     ---------------------------------------------------------- */
  const REGIONS = [
    { id: 'AWS_MUM',   provider: 'AWS',   city: 'Mumbai',         country: 'India',     lat: 19.0760, lon: 72.8777 },
    { id: 'AWS_HYD',   provider: 'AWS',   city: 'Hyderabad',      country: 'India',     lat: 17.3850, lon: 78.4867 },
    { id: 'AWS_SIN',   provider: 'AWS',   city: 'Singapore',      country: 'Singapore', lat:  1.3521, lon: 103.8198 },

    { id: 'GCP_MUM',   provider: 'GCP',   city: 'Mumbai',         country: 'India',     lat: 19.0760, lon: 72.8777 },
    { id: 'GCP_DEL',   provider: 'GCP',   city: 'Delhi',          country: 'India',     lat: 28.6139, lon: 77.2090 },
    { id: 'GCP_SIN',   provider: 'GCP',   city: 'Singapore',      country: 'Singapore', lat:  1.3521, lon: 103.8198 },

    { id: 'AZURE_CIN', provider: 'AZURE', city: 'Chennai',        country: 'India',     lat: 13.0827, lon: 80.2707 },
    { id: 'AZURE_SIN', provider: 'AZURE', city: 'South India',    country: 'India',     lat: 12.9716, lon: 77.5946 },
    { id: 'AZURE_SEA', provider: 'AZURE', city: 'Southeast Asia', country: 'Singapore', lat:  1.3521, lon: 103.8198 },
  ];

  /* ----------------------------------------------------------
     PROVIDER COLORS
     Must match style.css:
       --aws:   #E5A34A
       --gcp:   #6E8BD6
       --azure: #7E9BD8
     ---------------------------------------------------------- */
  const PROVIDER_COLORS = {
    AWS:   '#E5A34A',
    GCP:   '#6E8BD6',
    AZURE: '#7E9BD8',
  };

  /* ----------------------------------------------------------
     MAP PROJECTION
     ----------------------------------------------------------
     Geographic bounds chosen to fit all 9 regions comfortably
     with margin. Adjust bounds here if regions are added later.
     ---------------------------------------------------------- */
  const MAP = {
    viewBox: { w: 1000, h: 500 },
    bounds:  { lonMin: 66, lonMax: 108, latMin: 0, latMax: 34 },
    padding: 60,
  };

  /**
   * Project lat/lon → SVG viewBox coordinates.
   * Latitude is flipped (north = small y).
   */
  function projectRegion(lat, lon) {
    const { viewBox, bounds, padding } = MAP;
    const usableW = viewBox.w - padding * 2;
    const usableH = viewBox.h - padding * 2;

    const lonNorm = (lon - bounds.lonMin) / (bounds.lonMax - bounds.lonMin);
    const latNorm = (lat - bounds.latMin) / (bounds.latMax - bounds.latMin);

    return {
      x: padding + lonNorm * usableW,
      y: padding + (1 - latNorm) * usableH,
    };
  }

  /* ----------------------------------------------------------
     OFFSET ADJUSTMENT
     ----------------------------------------------------------
     AWS_SIN, GCP_SIN, AZURE_SEA and AZURE_SIN all sit near
     Singapore / South India. Without adjustment, their nodes
     would overlap on the map. Nudge them apart radially so
     all labels remain readable.
     ---------------------------------------------------------- */
  const OFFSETS = {
    AWS_SIN:   { dx: -14, dy:   8 },
    GCP_SIN:   { dx:  14, dy:  -8 },
    AZURE_SEA: { dx:   0, dy:  22 },
    AZURE_SIN: { dx:   0, dy: -18 },
  };

  /* ----------------------------------------------------------
     BUILD ENRICHED REGION OBJECTS (with x, y pre-computed)
     ---------------------------------------------------------- */
  function buildRegion(region) {
    const pos = projectRegion(region.lat, region.lon);
    const offset = OFFSETS[region.id] || { dx: 0, dy: 0 };
    return {
      id: region.id,
      provider: region.provider,
      city: region.city,
      country: region.country,
      label: region.provider + ' ' + region.city,
      lat: region.lat,
      lon: region.lon,
      x: Math.round(pos.x + offset.dx),
      y: Math.round(pos.y + offset.dy),
      color: PROVIDER_COLORS[region.provider],
    };
  }

  const PROJECTED_REGIONS = REGIONS.map(buildRegion);

  /* ----------------------------------------------------------
     LOOKUP HELPERS
     ---------------------------------------------------------- */

  /** Get a region by id, or null. */
  function getRegion(id) {
    return PROJECTED_REGIONS.find((r) => r.id === id) || null;
  }

  /** Unique provider list — e.g. ['AWS','GCP','AZURE'] */
  function listProviders() {
    return Array.from(new Set(PROJECTED_REGIONS.map((r) => r.provider)));
  }

  /** All regions grouped by provider: { AWS: [...], GCP: [...], AZURE: [...] } */
  function groupByProvider() {
    const groups = {};
    PROJECTED_REGIONS.forEach((r) => {
      (groups[r.provider] = groups[r.provider] || []).push(r);
    });
    return groups;
  }

  /* ----------------------------------------------------------
     EXPORTS
     ---------------------------------------------------------- */
  window.ROUTE_AI = {
    regions: PROJECTED_REGIONS,
    providers: listProviders(),
    colors: PROVIDER_COLORS,
    map: MAP,
    projectRegion: projectRegion,
    getRegion: getRegion,
    groupByProvider: groupByProvider,
  };

})(window);