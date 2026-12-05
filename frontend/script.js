
//const API_URL = "https://datarouteai.onrender.com/";
//const API_URL = "http://127.0.0.1:8000";
/*
const $ = (id) => document.getElementById(id);

const priorityControls = [
    { slider: "costSlider", number: "costWeight" },
    { slider: "latencySlider", number: "latencyWeight" },
    { slider: "reliabilitySlider", number: "reliabilityWeight" }
];

// ---------- Slider and number input synchronization ----------

function updateSliderFill(slider) {
    const min = Number(slider.min);
    const max = Number(slider.max);
    const value = Number(slider.value);
    const percentage = ((value - min) / (max - min)) * 100;

    slider.style.background =
        `linear-gradient(to right, #635bdb ${percentage}%, #e8e8ef ${percentage}%)`;
}

function clampPriority(value) {
    return Math.min(100, Math.max(0, Number(value)));
}

priorityControls.forEach(({ slider: sliderId, number: numberId }) => {
    const slider = $(sliderId);
    const number = $(numberId);

    slider.addEventListener("input", () => {
        number.value = slider.value;
        updateSliderFill(slider);
    });

    number.addEventListener("input", () => {
        if (number.value === "") return;

        const value = clampPriority(number.value);
        slider.value = value;
        updateSliderFill(slider);
    });

    number.addEventListener("blur", () => {
        const value = number.value === "" ? 0 : clampPriority(number.value);
        number.value = value;
        slider.value = value;
        updateSliderFill(slider);
    });

    updateSliderFill(slider);
});


// ---------- Formatting helpers ----------

function formatNumber(value, decimals = 2) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "N/A";

    return number.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}

function formatPercent(value, decimals = 2) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "N/A";

    return `${formatNumber(number * 100, decimals)}%`;
}

function formatValue(value, decimals = 2) {
    return value === undefined || value === null
        ? "N/A"
        : formatNumber(value, decimals);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function getFirst(object, keys, fallback = undefined) {
    for (const key of keys) {
        if (object && object[key] !== undefined && object[key] !== null) {
            return object[key];
        }
    }

    return fallback;
}

function getRouteName(route) {
    const path = getFirst(route, ["route", "path", "regions"]);

    if (Array.isArray(path)) return path.join(" → ");
    if (typeof path === "string") return path;

    return getFirst(route, ["route_id", "id"], "Route");
}

function getRouteType(route) {
    return String(
        getFirst(route, ["route_type", "type"], "Unknown")
    ).replaceAll("_", " ");
}

function getLatency(route) {
    return getFirst(route, [
        "total_latency_ms",
        "adjusted_latency_ms",
        "latency_ms"
    ]);
}

function getCost(route) {
    return getFirst(route, ["total_cost", "cost"]);
}

function getReliability(route) {
    return getFirst(route, ["total_reliability", "reliability"]);
}

function getScore(route) {
    return getFirst(route, ["score", "weighted_score", "total_score"]);
}


// ---------- Priority validation ----------

function readWeights() {
    const cost = Number($("costWeight").value);
    const latency = Number($("latencyWeight").value);
    const reliability = Number($("reliabilityWeight").value);

    const values = [cost, latency, reliability];

    if (values.some(value =>
        !Number.isFinite(value) || value < 0 || value > 100
    )) {
        throw new Error("Priority values must be between 0 and 100.");
    }

    if (values.every(value => value === 0)) {
        throw new Error("At least one priority must be greater than zero.");
    }

    return { cost, latency, reliability };
}


// ---------- Main optimization request ----------

$("optimizeBtn").addEventListener("click", optimizeRoute);

async function optimizeRoute() {
    const button = $("optimizeBtn");
    const status = $("status");

    const source = $("source").value;
    const destination = $("destination").value;
    const volume = Number($("volume").value);

    status.className = "status-message";
    status.textContent = "";

    try {
        if (source === destination) {
            throw new Error("Source and destination regions must be different.");
        }

        if (!Number.isFinite(volume) || volume <= 0) {
            throw new Error("Enter a valid traffic volume greater than zero.");
        }

        const weights = readWeights();

        button.disabled = true;
        button.querySelector("span:first-child").textContent = "Analyzing routes...";
        status.textContent = "Evaluating candidate routes and predicting traffic...";

        const response = await fetch(`${API_URL}/optimize-route`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                source_region: source,
                destination_region: destination,
                volume_gb: volume,
                weights: weights
            })
        });

        const data = await response.json();

        if (!response.ok) {
            const detail = data.detail;
            throw new Error(
                typeof detail === "string"
                    ? detail
                    : "The backend could not process this request."
            );
        }

        if (data.success === false) {
            throw new Error(
                data.optimization?.explanation || "No suitable route was found."
            );
        }

        displayResults(data);

        status.className = "status-message success";
        status.textContent = "Route analysis completed successfully.";

    } catch (error) {
        console.error("Optimization error:", error);

        status.className = "status-message error";
        status.textContent = error.message || "Something went wrong.";

    } finally {
        button.disabled = false;
        button.querySelector("span:first-child").textContent = "Find optimal route";
    }
}


// ---------- Display results ----------

function displayResults(data) {
    const optimization = data.optimization || {};
    const best = optimization.best_route || {};

    $("result").classList.remove("hidden");

    $("route").textContent = getRouteName(best);
    $("routeType").textContent = getRouteType(best);

    $("totalCost").textContent = getCost(best) !== undefined
        ? formatNumber(getCost(best))
        : "N/A";

    $("totalLatency").textContent = getLatency(best) !== undefined
        ? `${formatNumber(getLatency(best))} ms`
        : "N/A";

    $("totalReliability").textContent = getReliability(best) !== undefined
        ? formatPercent(getReliability(best))
        : "N/A";

    $("totalScore").textContent = getScore(best) !== undefined
        ? formatNumber(getScore(best), 5)
        : "N/A";

    const explanation = optimization.explanation;

    $("explanation").textContent =
        typeof explanation === "string"
            ? explanation
            : "The recommended route was selected using the configured optimization priorities.";

    displayCandidateRoutes(data, optimization, best);
    displayTrafficAnalysis(best);
}


// ---------- Candidate route comparison ----------

function displayCandidateRoutes(data, optimization, best) {
    const table = $("candidateTable");

    let candidates = getFirst(
        optimization,
        ["ranked_routes", "evaluated_routes", "routes"]
    );

    if (!Array.isArray(candidates) || candidates.length === 0) {
        candidates = data.evaluations;
    }

    if (!Array.isArray(candidates) || candidates.length === 0) {
        candidates = [best];
    }

    table.innerHTML = candidates.map((route, index) => {
        const routeId = getFirst(
            route,
            ["route_id", "id"],
            `Route ${index + 1}`
        );

        const isWinner =
            routeId === getFirst(best, ["route_id", "id"]) ||
            route === best;

        return `
            <tr>
                <td>${escapeHTML(routeId)} ${isWinner ? "★" : ""}</td>
                <td>${escapeHTML(getRouteType(route))}</td>
                <td>${formatValue(getCost(route))}</td>
                <td>${formatValue(getLatency(route))} ms</td>
                <td>${getReliability(route) !== undefined
                    ? formatPercent(getReliability(route))
                    : "N/A"}</td>
                <td>${formatValue(getScore(route), 5)}</td>
            </tr>
        `;
    }).join("");
}


// ---------- LSTM traffic analysis ----------

function displayTrafficAnalysis(best) {
    const container = $("trafficAnalysis");

    const hops = getFirst(best, ["hop_evaluations", "hops"], []);
    const hopList = Array.isArray(hops) ? hops : [];

    if (hopList.length === 0) {
        container.innerHTML = `
            <p class="empty-state">
                No traffic prediction details were returned.
            </p>
        `;
        return;
    }

    container.innerHTML = hopList.map((hop, index) => {
        const prediction = getFirst(hop, [
            "predicted_traffic_gb",
            "predicted_traffic",
            "prediction"
        ]);

        const baseline = getFirst(hop, [
            "baseline_mean_gb",
            "baseline"
        ]);

        const pressure = getFirst(hop, [
            "traffic_pressure_ratio",
            "pressure_ratio"
        ]);

        const timestamp = getFirst(hop, [
            "prediction_timestamp",
            "timestamp"
        ]);

        const predictionAvailable = getFirst(
            hop,
            ["prediction_available"],
            prediction !== undefined
        );

        const baselineAvailable = getFirst(
            hop,
            ["baseline_available"],
            baseline !== undefined
        );

        return `
            <div class="traffic-card">
                <span>HOP ${index + 1} ·
                    ${escapeHTML(getFirst(hop, ["source_region"], ""))}
                    → 
                    ${escapeHTML(getFirst(hop, ["destination_region"], ""))}
                </span>

                <strong>${predictionAvailable
                    ? `${formatValue(prediction)} GB`
                    : "Unavailable"}</strong>

                <small>
                    Historical baseline:
                    ${baselineAvailable
                        ? `${formatValue(baseline)} GB/hour`
                        : "Unavailable"}
                </small>

                <small>
                    Traffic pressure ratio:
                    ${pressure !== undefined
                        ? formatValue(pressure, 3)
                        : "N/A"}
                </small>

            </div>
        `;
    }).join("");
}

*/


/* ============================================================
   DATAROUTE AI — Shared frontend runtime (v3 — Fixed)
   ============================================================ */

(function (window, document) {
  'use strict';

  /* ============================================================
     § 1 — API BASE URL
     ============================================================ */
  const DEPLOYED_API = 'https://dataroute-ai-api.onrender.com';
  const LOCAL_API    = 'http://127.0.0.1:8000';

  function detectApiBase() {
    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '' || host === '0.0.0.0' || host.startsWith('192.168.') || host.endsWith('.local');
    return isLocal ? LOCAL_API : DEPLOYED_API;
  }

  const API_BASE = detectApiBase();

  /* ============================================================
     § 2 — API CLIENT
     ============================================================ */
  const API_TIMEOUT_MS = 90000;

  class ApiError extends Error {
    constructor(message, opts) {
      super(message);
      this.name = 'ApiError';
      this.status = (opts && opts.status) || 0;
      this.detail = (opts && opts.detail) || null;
    }
  }

  async function request(method, path, body) {
    const url = API_BASE + path;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    const options = {
      method: method,
      headers: { 'Accept': 'application/json' },
      signal: controller.signal,
    };

    if (body !== undefined && body !== null) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(url, options);
    } catch (err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        throw new ApiError('The request took too long. The server may be waking up — try again in 30 seconds.', { status: 0 });
      }
      throw new ApiError('Could not reach the API. Check your connection or that the backend is running.', { status: 0 });
    }
    clearTimeout(timer);

    let data = null;
    const text = await response.text();
    if (text) {
      try { data = JSON.parse(text); } catch (_) { data = { detail: text }; }
    }

    if (!response.ok) {
      const detail = data && data.detail ? data.detail : (data && data.message) || `Request failed (${response.status})`;
      const message = typeof detail === 'string' ? detail : 'The backend could not process this request.';
      throw new ApiError(message, { status: response.status, detail: detail });
    }

    return data;
  }

  const api = {
    base: API_BASE,
    get: (path) => request('GET', path, undefined),
    post: (path, body) => request('POST', path, body),
  };

  /* ============================================================
     § 3 — SESSION STORAGE
     ============================================================ */
  const store = {
    get(key, fallback) {
      try {
        const raw = window.sessionStorage.getItem(key);
        if (raw == null) return fallback === undefined ? null : fallback;
        return JSON.parse(raw);
      } catch (_) { return fallback === undefined ? null : fallback; }
    },
    set(key, value) {
      try { window.sessionStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
    },
    remove(key) { try { window.sessionStorage.removeItem(key); } catch (_) {} },
  };

  /* ============================================================
     § 4 — FORMATTING HELPERS
     ============================================================ */
  const fmt = {
    number(value, decimals) { const n = Number(value); if (!Number.isFinite(n)) return '—'; return n.toLocaleString('en-IN', { minimumFractionDigits: decimals == null ? 2 : decimals, maximumFractionDigits: decimals == null ? 2 : decimals }); },
    percent(value, decimals) { const n = Number(value); if (!Number.isFinite(n)) return '—'; return (n * 100).toFixed(decimals == null ? 2 : decimals) + '%'; },
    ms(value, decimals) { const n = Number(value); if (!Number.isFinite(n)) return '—'; return n.toFixed(decimals == null ? 1 : decimals) + ' ms'; },
    currency(value, currency) { const n = Number(value); if (!Number.isFinite(n)) return '—'; return (currency || '$') + n.toFixed(2); },
    score(value, decimals) { const n = Number(value); if (!Number.isFinite(n)) return '—'; return n.toFixed(decimals == null ? 3 : decimals); },
    regionLabel(regionId) { return String(regionId || '').replace(/_/g, ' '); },
    providerOf(regionId) { const p = String(regionId || '').split('_')[0].toLowerCase(); return ['aws', 'gcp', 'azure'].includes(p) ? p : 'unknown'; },
    datetime(isoString) { if (!isoString) return '—'; try { const d = new Date(isoString); if (isNaN(d.getTime())) return isoString; return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (_) { return isoString; } },
  };

  /* ============================================================
     § 5 — DOM HELPERS
     ============================================================ */
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  function escapeHtml(str) { return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c])); }

  /* ============================================================
     § 6 — GLOBAL API STATUS CHECK
     ============================================================ */
  async function checkGlobalApiStatus() {
    const dot = document.getElementById('sidebarStatusDot');
    const label = document.getElementById('sidebarStatusLabel');
    const detail = document.getElementById('sidebarStatusDetail');

    if (!dot || !label) return; // Exit if sidebar isn't on this page

    try {
      await api.get('/');
      dot.className = 'status-dot is-live';
      label.textContent = 'System Online';
      if (detail) detail.textContent = 'Backend API';
    } catch (err) {
      dot.className = 'status-dot is-error';
      label.textContent = 'Offline';
      if (detail) detail.textContent = 'API unreachable';
    }
  }

  /* ============================================================
     § 7 — SIDEBAR NAVIGATION
     ============================================================ */
  function initNavigation() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const openBtn = document.getElementById('sidebarOpen');
    const closeBtn = document.getElementById('sidebarClose');

    if (sidebar) {
      // --- Mobile Drawer Logic ---
      const openSidebar = () => { sidebar.classList.add('is-open'); if (backdrop) backdrop.classList.add('is-open'); document.body.style.overflow = 'hidden'; };
      const closeSidebar = () => { sidebar.classList.remove('is-open'); if (backdrop) backdrop.classList.remove('is-open'); document.body.style.overflow = ''; };

      if (openBtn) openBtn.addEventListener('click', openSidebar);
      if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
      if (backdrop) backdrop.addEventListener('click', closeSidebar);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSidebar(); });
      $$('.nav-link', sidebar).forEach(link => link.addEventListener('click', () => { if (window.innerWidth <= 900) closeSidebar(); }));

      // --- Auto-highlight Active Link ---
      const currentPath = window.location.pathname.split('/').pop() || 'dashboard.html';
      $$('.nav-link', sidebar).forEach(link => {
        const href = link.getAttribute('href');
        if (href === currentPath) link.classList.add('active');
        else link.classList.remove('active');
      });

      // --- COLLAPSIBLE SIDEBAR LOGIC ---
      const sidebarToggle = document.getElementById('sidebarToggle');
      const appShell = document.querySelector('.app-shell');
      
      if (sidebarToggle && appShell) {
        // Restore state from previous visit
        const wasCollapsed = store.get('sidebarCollapsed', false);
        if (wasCollapsed) {
          appShell.classList.add('sidebar-collapsed');
        }

        sidebarToggle.addEventListener('click', () => {
          const isCollapsed = appShell.classList.toggle('sidebar-collapsed');
          store.set('sidebarCollapsed', isCollapsed);
          // Re-hydrate icons so the icon stays correct
          if (typeof window.hydrateIcons === 'function') {
            window.hydrateIcons();
          }
        });
      }
      // ---------------------------------
    }
  }

  /* ============================================================
     § 8 — GLOBAL BOOT
     ============================================================ */
  function boot() {
    // 1. Safe icon hydration
    if (typeof window.hydrateIcons === 'function') {
      try { window.hydrateIcons(); } catch (e) { console.warn('Icon hydration failed:', e); }
    }
    
    // 2. Navigation
    initNavigation();
    
    // 3. Status check
    checkGlobalApiStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* ============================================================
     EXPORTS
     ============================================================ */
  window.api = api;
  window.store = store;
  window.fmt = fmt;
  window.$ = $;
  window.$$ = $$;
  window.escapeHtml = escapeHtml;
  window.API_BASE = API_BASE;

})(window, document);