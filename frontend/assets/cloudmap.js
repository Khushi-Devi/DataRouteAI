/* ============================================================
   DATAROUTE AI — Cloud Network Map  (v9 — Stable Leaflet)
   ============================================================ */

(function (window) {
  'use strict';

  const mapStyles = `
    .leaflet-container { background: #121828; font-family: "Inter", sans-serif; }
    .leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(0.6) contrast(1.2); }
    .leaflet-control-attribution { display: none !important; }
    .leaflet-bar a { background-color: #242A3A !important; color: #FFFFFF !important; border-bottom-color: #35445B !important; }
    .leaflet-bar a:hover { background-color: #35445B !important; }
    
    .route-marker {
      display: flex; align-items: center; justify-content: center;
      width: 24px; height: 24px;
      background: #121828; border: 2px solid; border-radius: 50%;
      box-shadow: 0 0 10px rgba(0,0,0,0.8); transition: transform 0.2s;
    }
    .route-marker:hover { transform: scale(1.2); z-index: 1000 !important; }
    .route-marker.aws { border-color: #E5A34A; }
    .route-marker.gcp { border-color: #6E8BD6; }
    .route-marker.azure { border-color: #7E9BD8; }
    .route-marker::after { content: ""; width: 8px; height: 8px; border-radius: 50%; }
    .route-marker.aws::after { background: #E5A34A; }
    .route-marker.gcp::after { background: #6E8BD6; }
    .route-marker.azure::after { background: #7E9BD8; }

    .marker-label {
      position: absolute; top: 26px; left: 50%; transform: translateX(-50%);
      white-space: nowrap; font-family: "Space Grotesk", sans-serif;
      font-size: 10px; font-weight: 600; color: #A8B2C4;
      text-shadow: 0 1px 3px #121828, 0 0 4px #121828; pointer-events: none;
    }

    /* Animated pulsing line for the winning route */
    @keyframes dash { to { stroke-dashoffset: -20; } }
    .route-winner-anim { animation: dash 1s linear infinite; stroke-linecap: round; }
  `;

  function injectStyles() {
    if (document.getElementById('cm-styles')) return;
    const style = document.createElement('style');
    style.id = 'cm-styles'; style.innerHTML = mapStyles;
    document.head.appendChild(style);
  }

  /* Generate a smooth curve (Quadratic Bezier) between two points */
  function getCurvedPoints(lat1, lon1, lat2, lon2, curveIntensity = 0.15) {
    const points = [];
    const steps = 20;
    const midLat = (lat1 + lat2) / 2;
    const midLon = (lon1 + lon2) / 2;
    const dx = lat2 - lat1;
    const dy = lon2 - lon1;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    
    const nx = -dy / dist;
    const ny = dx / dist;
    const ctrlLat = midLat + (nx * dist * curveIntensity);
    const ctrlLon = midLon + (ny * dist * curveIntensity);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lat = (1 - t) * (1 - t) * lat1 + 2 * (1 - t) * t * ctrlLat + t * t * lat2;
      const lon = (1 - t) * (1 - t) * lon1 + 2 * (1 - t) * t * ctrlLon + t * t * lon2;
      points.push([lat, lon]);
    }
    return points;
  }

  function renderCloudMap(containerId, options) {
    if (!window.L) {
      console.error('Leaflet library is not loaded. Add the script tag to your HTML head.');
      return null;
    }

    const container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    if (!container) return null;

    injectStyles();
    
    // Clear previous map instance if it exists
    if (container._leaflet_id) { 
      container._leaflet_map.remove(); 
    }
    container.innerHTML = ''; 
    
    const map = L.map(container, { zoomControl: false, attributionControl: false, scrollWheelZoom: false });
    container._leaflet_map = map;

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 10, minZoom: 2 }).addTo(map);

    const regions = window.ROUTE_AI.regions;
    const bounds = [];

    // 1. Draw Candidate Routes
    if (options.candidateRoutes && Array.isArray(options.candidateRoutes)) {
      options.candidateRoutes.forEach(routeInfo => {
        const isWinner = options.highlightRoute && options.highlightRoute.join('|') === routeInfo.route.join('|');
        if (isWinner) return; 

        const routePath = routeInfo.route;
        const routeName = routePath.join(' → ');

        for (let i = 0; i < routePath.length - 1; i++) {
          const a = window.ROUTE_AI.getRegion(routePath[i]);
          const b = window.ROUTE_AI.getRegion(routePath[i+1]);
          if (!a || !b) continue;

          const offset = (i === 0) ? 0.15 : 0.25; 
          const points = getCurvedPoints(a.lat, a.lon, b.lat, b.lon, offset);

          const line = L.polyline(points, {
            color: 'rgba(168, 178, 196, 0.25)', weight: 1.5, dashArray: '4, 4'
          }).addTo(map);
          line.bindTooltip(routeName, { sticky: true });
        }
      });
    }

    // 2. Draw Winning Route
    if (options.highlightRoute && options.highlightRoute.length > 1) {
      const routeName = options.highlightRoute.join(' → ');
      
      for (let i = 0; i < options.highlightRoute.length - 1; i++) {
        const a = window.ROUTE_AI.getRegion(options.highlightRoute[i]);
        const b = window.ROUTE_AI.getRegion(options.highlightRoute[i+1]);
        if (!a || !b) continue;

        const points = getCurvedPoints(a.lat, a.lon, b.lat, b.lon, 0.15);
        
        const base = L.polyline(points, { color: '#6E8BD6', weight: 3, opacity: 1 }).addTo(map);
        L.polyline(points, { color: '#FFFFFF', weight: 2, opacity: 0.9, className: 'route-winner-anim', dashArray: '10, 15' }).addTo(map);
        
        base.bindTooltip(routeName, { sticky: true });
      }
    }

    // 3. Draw Nodes
    const locationCounts = {};
    regions.forEach(r => { const key = `${r.lat},${r.lon}`; locationCounts[key] = (locationCounts[key] || 0) + 1; });
    let currentLocationIndex = {};

    regions.forEach(r => {
      bounds.push([r.lat, r.lon]);
      const key = `${r.lat},${r.lon}`;
      currentLocationIndex[key] = (currentLocationIndex[key] || 0) + 1;
      
      const totalAtLoc = locationCounts[key];
      const indexAtLoc = currentLocationIndex[key];
      
      let latOffset = 0, lonOffset = 0;
      if (totalAtLoc > 1) {
        const angle = (indexAtLoc - 1) * (Math.PI / (totalAtLoc - 1)) - (Math.PI / 4);
        latOffset = 0.6 * Math.sin(angle);
        lonOffset = 0.6 * Math.cos(angle);
      }

      const displayLat = r.lat + latOffset;
      const displayLon = r.lon + lonOffset;
      const providerClass = r.provider.toLowerCase();
      
      const icon = L.divIcon({
        className: '',
        html: `
          <div style="position: relative;">
            <div class="route-marker ${providerClass}"></div>
            <div class="marker-label">${r.id.replace(/_/g, ' ')}</div>
          </div>
        `,
        iconSize: [24, 24], iconAnchor: [12, 12]
      });

      const marker = L.marker([displayLat, displayLon], { icon }).addTo(map);
      marker.bindTooltip(`${r.provider} · ${r.city}`, { direction: 'top', offset: [0, -10] });
      if (options.onNodeClick) marker.on('click', () => options.onNodeClick(r.id));
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }

  window.renderCloudMap = renderCloudMap;

})(window);