
const API_URL = "https://datarouteai.onrender.com/";
//const API_URL = "http://127.0.0.1:8000";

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
