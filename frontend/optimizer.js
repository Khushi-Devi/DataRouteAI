/* ============================================================
   DATAROUTE AI — Optimizer Logic (v2 — with charts)
   ============================================================ */

(function () {
  'use strict';

  let mapInstance = null; 

  // Load Chart.js dynamically
  function loadChartJs() {
    if (window.Chart) return Promise.resolve();
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/chart.js';
      s.onload = resolve;
      document.head.appendChild(s);
    });
  }

  function populateRegionSelects() {
    const sourceSelect = document.getElementById('sourceRegion');
    const destSelect = document.getElementById('destRegion');
    const sorted = [...window.ROUTE_AI.regions].sort((a, b) => a.id.localeCompare(b.id));

    sorted.forEach(r => {
      const text = `${r.provider} - ${r.city} (${r.id})`;
      sourceSelect.add(new Option(text, r.id));
      destSelect.add(new Option(text, r.id));
    });
    sourceSelect.value = 'AWS_MUM';
    destSelect.value = 'AWS_HYD';
  }

  function readWeights() {
    return {
      cost: Number(document.getElementById('costNum').value),
      latency: Number(document.getElementById('latencyNum').value),
      reliability: Number(document.getElementById('reliabilityNum').value)
    };
  }

  function setStatus(message, isError = false) {
    const el = document.getElementById('statusMessage');
    el.textContent = message;
    el.style.color = isError ? 'var(--danger)' : 'var(--accent)';
  }

  function renderChart(candidates) {
    const ctx = document.getElementById('scoreChart');
    if (!ctx) return;

    const labels = candidates.map(c => c.route_id);
    const data = candidates.map(c => c.score);
    const colors = candidates.map(c => c.route_id === candidates[0].route_id ? '#6E8BD6' : '#35445B');

    if (window.scoreChartInstance) {
      window.scoreChartInstance.destroy();
    }

    window.scoreChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Optimization Score (Lower is better)',
          data: data,
          backgroundColor: colors,
          borderRadius: 4,
          barThickness: 16
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => `Score: ${item.raw.toFixed(5)}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#6B7A8F' } },
          y: { grid: { color: '#242A3A' }, ticks: { color: '#6B7A8F' } }
        }
      }
    });
  }

  function displayResults(data) {
    document.getElementById('emptyResults').classList.add('hidden');
    document.getElementById('resultsContent').classList.remove('hidden');

    const opt = data.optimization;
    const best = opt.best_route;

    // Metric Cards
    document.getElementById('bestRouteId').textContent = best.route_id;
    document.getElementById('bestRouteType').textContent = best.route_type.replace(/_/g, ' ').toUpperCase();
    document.getElementById('resCost').textContent = fmt.currency(best.total_cost);
    document.getElementById('resLatency').textContent = fmt.ms(best.total_latency_ms);
    document.getElementById('resReliability').textContent = fmt.percent(best.total_reliability);
    document.getElementById('resScore').textContent = fmt.score(best.score, 5);

    // Route Viz
    const vizContainer = document.getElementById('bestRouteViz');
    vizContainer.innerHTML = '';
    best.route.forEach((regionId, index) => {
      const node = document.createElement('div');
      node.className = `route-node ${fmt.providerOf(regionId)}`;
      node.textContent = regionId;
      vizContainer.appendChild(node);
      if (index < best.route.length - 1) {
        const arrow = document.createElement('span');
        arrow.className = 'route-arrow';
        arrow.textContent = '→';
        vizContainer.appendChild(arrow);
      }
    });

    // Map Highlighting
    if (mapInstance) {
      mapInstance._leaflet_map.remove();
    }
     // RENDER THE MAP
    // We pass ALL 8 routes to the map so it can draw them as faint curves.
    // We also pass the winning route so it can highlight it.
    renderCloudMap('optimizerMapContainer', {
      interactive: false,
      showEdges: false, // Turn off the 36 background edges to reduce clutter
      candidateRoutes: opt.ranked_routes, // Pass all 8 routes
      highlightRoute: best.route         // Highlight the winner
    });
    // Explanation & Hops
    document.getElementById('explanationText').textContent = opt.explanation;
    const hopList = document.getElementById('hopList');
    hopList.innerHTML = '';
    best.hop_evaluations.forEach(hop => {
      const badge = hop.congestion_adjustment_available 
        ? `<span class="pill ${hop.congestion_adjustment_pct > 0 ? 'pill-warning' : 'pill-success'}">${hop.congestion_adjustment_pct > 0 ? '+' : ''}${hop.congestion_adjustment_pct.toFixed(1)}% Congestion</span>`
        : `<span class="pill pill-danger">N/A</span>`;
      hopList.innerHTML += `
        <div class="hop-card">
          <div class="hop-card-head">
            <div class="hop-card-path">${hop.source_region} → ${hop.destination_region}</div>
            ${badge}
          </div>
          <div class="hop-card-metrics">
            <div class="hop-metric"><span>Cost</span><span>${fmt.currency(hop.cost)}</span></div>
            <div class="hop-metric"><span>Base Latency</span><span>${fmt.ms(hop.base_latency_ms)}</span></div>
            <div class="hop-metric"><span>Adj. Latency</span><span>${fmt.ms(hop.adjusted_latency_ms)}</span></div>
          </div>
        </div>
      `;
    });

    // Chart
    renderChart(opt.ranked_routes);

    // Candidate Table
    const tbody = document.getElementById('candidateTableBody');
    tbody.innerHTML = '';
    opt.ranked_routes.forEach(route => {
      const isWinner = route.route_id === best.route_id;
      const tr = document.createElement('tr');
      if (isWinner) tr.className = 'is-best';
      tr.innerHTML = `
        <td>${route.route_id} ${isWinner ? '★' : ''}</td>
        <td>${route.route_type.replace(/_/g, ' ')}</td>
        <td>${route.route.join(' → ')}</td>
        <td>${fmt.currency(route.total_cost)}</td>
        <td>${fmt.ms(route.total_latency_ms)}</td>
        <td>${fmt.score(route.score, 5)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function runOptimization() {
    const btn = document.getElementById('optimizeBtn');
    const source = document.getElementById('sourceRegion').value;
    const dest = document.getElementById('destRegion').value;
    const volume = Number(document.getElementById('volumeGB').value);
    const weights = readWeights();

    if (source === dest) return setStatus('Source and destination must be different.', true);
    if (volume <= 0) return setStatus('Volume must be greater than zero.', true);

    btn.disabled = true;
    btn.innerHTML = `<span>Optimizing...</span> <span data-icon="refresh" data-size="16" style="animation: spin 1s linear infinite;"></span>`;
    hydrateIcons();
    setStatus('Evaluating candidate routes...');

    try {
      const data = await api.post('/optimize-route', {
        source_region: source, destination_region: dest, volume_gb: volume, weights: weights
      });

      if (data.success === false) throw new Error(data.reason || 'No suitable route found.');
      store.set('lastOptimization', data);
      
      await loadChartJs(); // Load charts
      displayResults(data);
      setStatus('Analysis complete.', false);

    } catch (err) {
      console.error(err);
      setStatus(err.message || 'Optimization failed.', true);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<span>Optimize Route</span> <span data-icon="arrow-right" data-size="16"></span>`;
      hydrateIcons();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    populateRegionSelects();
    const style = document.createElement('style');
    style.innerHTML = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
    document.head.appendChild(style);
    document.getElementById('optimizeBtn').addEventListener('click', runOptimization);
  });

})();