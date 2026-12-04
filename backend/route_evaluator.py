
from backend.route_cost import calculate_route_cost


# --------------------------------------------------
# CONGESTION ADJUSTMENT CONFIGURATION
# --------------------------------------------------

CONGESTION_SENSITIVITY = 0.25
MAX_LATENCY_PENALTY = 1.0


def calculate_congestion_adjustment(
    predicted_traffic_gb,
    baseline_mean_gb
):
    """
    Calculate a heuristic congestion adjustment.

    Both inputs represent traffic volume over one hour.
    Returns the traffic pressure ratio and latency penalty.
    """

    if baseline_mean_gb is None or baseline_mean_gb <= 0:
        return None, None

    if predicted_traffic_gb is None:
        return None, None

    # Traffic volume cannot be physically negative.
    predicted_traffic_gb = max(
        0.0,
        float(predicted_traffic_gb)
    )

    baseline_mean_gb = float(baseline_mean_gb)

    pressure_ratio = (
        predicted_traffic_gb / baseline_mean_gb
    )

    adjustment_factor = min(
        CONGESTION_SENSITIVITY * max(
            0.0,
            pressure_ratio - 1.0
        ),
        MAX_LATENCY_PENALTY
    )

    return pressure_ratio, adjustment_factor


# --------------------------------------------------
# PROVIDER AND TRANSFER TYPE
# --------------------------------------------------

def get_provider(region_id):
    return region_id.split("_")[0]


def get_transfer_type(source_region, destination_region):

    source_provider = get_provider(source_region)
    destination_provider = get_provider(destination_region)

    if source_provider == destination_provider:
        return "INTER_REGION_EGRESS"

    return "INTERNET_EGRESS"


# --------------------------------------------------
# EVALUATE A SINGLE ROUTE
# --------------------------------------------------

def evaluate_route(route, volume_gb, prediction_cache=None):

    if prediction_cache is None:
        prediction_cache = {}

    hops = route["hops"]

    hop_results = []

    total_cost = 0.0
    total_base_latency = 0.0
    total_adjusted_latency = 0.0
    total_success_probability = 1.0

    for i in range(len(hops) - 1):

        source_region = hops[i]
        destination_region = hops[i + 1]

        hop_id = f"{source_region}->{destination_region}"

        transfer_type = get_transfer_type(
            source_region,
            destination_region
        )

        # ------------------------------------------
        # 1. GET LSTM PREDICTION (WITH CACHE)
        # ------------------------------------------

        if hop_id not in prediction_cache:

            try:
                # Lazy import avoids loading TensorFlow
                # until a prediction is actually needed.
                from backend.traffic_predictor import predict_traffic

                prediction_cache[hop_id] = predict_traffic(
                    source_region,
                    destination_region
                )

            except Exception as error:
                prediction_cache[hop_id] = {
                    "prediction_available": False,
                    "baseline_available": False,
                    "error": str(error)
                }

        prediction = prediction_cache[hop_id]

        prediction_available = (
            prediction.get("prediction_available", True)
            and prediction.get("predicted_traffic_gb") is not None
        )

        baseline_available = (
            prediction.get("baseline_available", False)
            and prediction.get("baseline_mean_gb") is not None
        )

        predicted_traffic = (
            prediction.get("predicted_traffic_gb")
            if prediction_available
            else None
        )

        baseline_mean = (
            prediction.get("baseline_mean_gb")
            if baseline_available
            else None
        )

        # ------------------------------------------
        # 2. GET COST AND NETWORK METRICS
        # ------------------------------------------

        result = calculate_route_cost(
            provider_id=get_provider(source_region),
            source_region=source_region,
            destination_region=destination_region,
            transfer_type=transfer_type,
            volume_gb=volume_gb
        )

        if not result["cost"]["available"]:
            return {
                "available": False,
                "route_id": route["route_id"],
                "route": hops,
                "reason": f"Cost unavailable for hop: {hop_id}"
            }

        if not result["network"]["available"]:
            return {
                "available": False,
                "route_id": route["route_id"],
                "route": hops,
                "reason": f"Network metrics unavailable for hop: {hop_id}"
            }

        cost = float(result["cost"]["cost"])

        base_latency = float(
            result["network"]["latency_ms"]
        )

        packet_loss = float(
            result["network"]["packet_loss_pct"]
        )

        reliability = float(
            result["network"]["reliability"]
        )

        # ------------------------------------------
        # 3. CALCULATE TRAFFIC PRESSURE
        # ------------------------------------------

        pressure_ratio, adjustment_factor = (
            calculate_congestion_adjustment(
                predicted_traffic,
                baseline_mean
            )
        )

        if adjustment_factor is not None:
            adjusted_latency = (
                base_latency * (1 + adjustment_factor)
            )
            adjustment_pct = adjustment_factor * 100
            adjustment_available = True
        else:
            # Keep measured latency when LSTM or baseline
            # information is unavailable.
            adjusted_latency = base_latency
            adjustment_pct = None
            adjustment_available = False

        # ------------------------------------------
        # 4. UPDATE ROUTE TOTALS
        # ------------------------------------------

        total_cost += cost
        total_base_latency += base_latency
        total_adjusted_latency += adjusted_latency

        total_success_probability *= reliability

        # ------------------------------------------
        # 5. SAVE HOP-LEVEL EVALUATION
        # ------------------------------------------

        hop_results.append({

            "hop_number": i + 1,

            "source_region": source_region,
            "destination_region": destination_region,

            "transfer_type": transfer_type,

            "cost": round(cost, 6),

            "base_latency_ms": round(
                base_latency, 4
            ),

            "adjusted_latency_ms": round(
                adjusted_latency, 4
            ),

            # Keep latency_ms as the adjusted value
            # for compatibility with existing consumers.
            "latency_ms": round(
                adjusted_latency, 4
            ),

            "congestion_adjustment_pct": (
                round(adjustment_pct, 4)
                if adjustment_pct is not None
                else None
            ),

            "packet_loss_pct": packet_loss,
            "reliability": reliability,

            "predicted_traffic_gb": predicted_traffic,

            "baseline_mean_gb": baseline_mean,

            "traffic_pressure_ratio": (
                round(pressure_ratio, 4)
                if pressure_ratio is not None
                else None
            ),

            "prediction_timestamp": prediction.get(
                "prediction_timestamp"
            ),

            "prediction_available": prediction_available,

            "baseline_available": baseline_available,

            "congestion_adjustment_available": (
                adjustment_available
            ),

            "prediction_error": prediction.get("error")
        })

    # ----------------------------------------------
    # 6. CALCULATE FINAL ROUTE METRICS
    # ----------------------------------------------

    total_packet_loss = (
        1 - total_success_probability
    ) * 100

    total_latency_adjustment_pct = (
        (
            (total_adjusted_latency - total_base_latency)
            / total_base_latency
        ) * 100
        if total_base_latency > 0
        else 0.0
    )

    return {
        "available": True,

        "route_id": route["route_id"],
        "route_type": route["type"],
        "route": hops,

        "volume_gb": volume_gb,

        "total_cost": round(total_cost, 4),

        # Optimizer uses this adjusted latency.
        "total_latency_ms": round(
            total_adjusted_latency, 4
        ),

        "total_base_latency_ms": round(
            total_base_latency, 4
        ),

        "total_latency_adjustment_pct": round(
            total_latency_adjustment_pct, 4
        ),

        "total_packet_loss_pct": round(
            total_packet_loss, 6
        ),

        "total_reliability": round(
            total_success_probability, 6
        ),

        "hops": hop_results
    }


# --------------------------------------------------
# EVALUATE ALL CANDIDATE ROUTES
# --------------------------------------------------

def evaluate_routes(routes, volume_gb):

    results = []

    # One cache shared by every candidate route
    # within this evaluation request.
    prediction_cache = {}

    for route in routes:

        result = evaluate_route(
            route,
            volume_gb,
            prediction_cache
        )

        results.append(result)

    return results
