import json
import csv
import requests
from pathlib import Path
from itertools import permutations
from datetime import datetime

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = BASE_DIR / "data" / "network_metrics.csv"
RESULT_DIR = BASE_DIR / "tests" / "results"

API_URL = "http://127.0.0.1:8000/optimize-route"

WEIGHTS = {
    "cost": 0.15,
    "latency": 0.70,
    "reliability": 0.15
}

TRAFFIC_VOLUME = 500


def main():
    RESULT_DIR.mkdir(parents=True, exist_ok=True)

    with open(DATA_FILE, newline="") as file:
        rows = list(csv.DictReader(file))

    regions = sorted({
        row["source_region"] for row in rows
    } | {
        row["destination_region"] for row in rows
    })

    scenarios = list(permutations(regions, 2))

    results = []
    summary = []

    for index, (source, destination) in enumerate(scenarios, 1):
        print(f"[{index}/72] {source} -> {destination}")

        payload = {
            "source_region": source,
            "destination_region": destination,
            "volume_gb": TRAFFIC_VOLUME,
            "weights": WEIGHTS
        }

        try:
            response = requests.post(
                API_URL, json=payload, timeout=180
            )
            response.raise_for_status()
            data = response.json()

            optimization = data.get("optimization", {})
            best_route = optimization.get("best_route") or {}
            print(f"  Winner: {best_route.get('route_id', 'N/A')}")
            print(f"  Route type: {best_route.get('route_type', 'N/A')}")
            print(f"  Cost: {best_route.get('total_cost', 'N/A')}")
            print(f"  Adjusted latency: {best_route.get('total_latency_ms', 'N/A')} ms")
            print(f"  Reliability: {best_route.get('total_reliability', 'N/A')}")
            print("-" * 45)
            route_type = best_route.get("route_type", "unknown")

            results.append({
                "source": source,
                "destination": destination,
                "success": True,
                "response": data
            })

            summary.append({
                "source": source,
                "destination": destination,
                "route_type": route_type,
                "route_id": best_route.get("route_id"),
                "cost": best_route.get("total_cost"),
                "latency": best_route.get("total_latency_ms"),
                "reliability": best_route.get("total_reliability"),
                "success": True
            })

        except Exception as error:
            print(f"  FAILED: {error}")

            results.append({
                "source": source,
                "destination": destination,
                "success": False,
                "error": str(error)
            })

            summary.append({
                "source": source,
                "destination": destination,
                "success": False,
                "error": str(error)
            })

    with open(RESULT_DIR / "latency_focused_results.json", "w") as file:
        json.dump(results, file, indent=4)

    with open(
        RESULT_DIR / "latency_focused_summary.csv",
        "w", newline=""
    ) as file:
        if summary:
            writer = csv.DictWriter(file, fieldnames=summary[0].keys())
            writer.writeheader()
            writer.writerows(summary)

    print("\nLATENCY-FOCUSED TEST COMPLETE")
    print(f"Total scenarios: {len(scenarios)}")
    print(f"Successful: {sum(r['success'] for r in results)}")
    print(f"Failed: {sum(not r['success'] for r in results)}")


if __name__ == "__main__":
    main()