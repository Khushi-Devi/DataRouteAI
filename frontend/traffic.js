/* ============================================================
   DATAROUTE AI — Traffic Intelligence Logic
   ============================================================ */

(function () {
  'use strict';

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

  function setStatus(message, isError = false) {
    const el = document.getElementById('statusMessage');
    el.textContent = message;
    el.style.color = isError ? 'var(--danger)' : 'var(--accent)';
  }

  function renderChart(predicted, baseline) {
    const ctx = document.getElementById('trafficChart');
    if (!ctx) return;

    const isHighPressure = predicted > baseline;
    const predColor = isHighPressure ? '#E8B86D' : '#6FCF97';
    const baseColor = '#35445B';

    if (window.trafficChartInstance) {
      window.trafficChartInstance.destroy();
    }

    window.trafficChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Historical Baseline', 'LSTM Prediction'],
        datasets: [{
          data: [baseline, predicted],
          backgroundColor: [baseColor, predColor],
          borderRadius: 4,
          barThickness: 40
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => `${item.raw.toFixed(2)} GB/hr`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#A8B2C4', font: { size: 12, weight: '600' } } },
          y: { 
            grid: { color: '#242A3A' }, 
            ticks: { color: '#6B7A8F' },
            beginAtZero: true
          }
        }
      }
    });
  }

  function displayResults(data) {
    document.getElementById('emptyResults').classList.add('hidden');
    document.getElementById('resultsContent').classList.remove('hidden');

    const pred = data.prediction;
    
    document.getElementById('routeLabel').textContent = pred.source_region + ' → ' + pred.destination_region;

    const predicted = pred.predicted_traffic_gb;
    const baseline = pred.baseline_mean_gb;
    const pressure = predicted / baseline;

    // NEW: Percentage difference
    const pctDiff = ((predicted - baseline) / baseline) * 100;
    const pctDiffStr = (pctDiff >= 0 ? '+' : '') + pctDiff.toFixed(1) + '%';
    const pctDiffLabel = pctDiff >= 0 ? 'above baseline' : 'below baseline';
    const pctDiffColor = pctDiff >= 0 ? 'var(--warning)' : 'var(--success)';

    document.getElementById('predictedVal').textContent = predicted.toFixed(2);
    document.getElementById('baselineVal').textContent = baseline.toFixed(2);
    document.getElementById('pressureVal').textContent = pressure.toFixed(3);

    // NEW: Update the pressure label with percentage difference
    const pressureLabel = document.getElementById('pressureLabel');
    if (pressure > 1.0) {
      pressureLabel.innerHTML = `${pctDiffStr} ${pctDiffLabel} · <span style="color:var(--warning);font-weight:600;">Penalty applied</span>`;
      pressureLabel.style.color = pctDiffColor;
    } else {
      pressureLabel.innerHTML = `${pctDiffStr} ${pctDiffLabel} · <span style="color:var(--success);font-weight:600;">No penalty</span>`;
      pressureLabel.style.color = pctDiffColor;
    }

    renderChart(predicted, baseline);
  }

  async function runPrediction() {
    const btn = document.getElementById('predictBtn');
    const source = document.getElementById('sourceRegion').value;
    const dest = document.getElementById('destRegion').value;

    if (source === dest) return setStatus('Source and destination must be different.', true);

    btn.disabled = true;
    btn.innerHTML = `<span>Predicting...</span> <span data-icon="refresh" data-size="16" style="animation: spin 1s linear infinite;"></span>`;
    hydrateIcons();
    setStatus('Running LSTM model...');

    try {
      const data = await api.post('/predict-traffic', {
        source_region: source, destination_region: dest
      });

      if (!data.success) throw new Error(data.detail || 'Prediction failed.');
      
      await loadChartJs();
      displayResults(data);
      setStatus('Prediction complete.', false);

    } catch (err) {
      console.error(err);
      setStatus(err.message || 'Prediction failed.', true);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<span>Predict Traffic</span> <span data-icon="traffic" data-size="16"></span>`;
      hydrateIcons();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    populateRegionSelects();
    
    const style = document.createElement('style');
    style.innerHTML = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
    document.head.appendChild(style);

    document.getElementById('predictBtn').addEventListener('click', runPrediction);
  });

})();