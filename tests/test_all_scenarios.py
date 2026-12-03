
import csv
import json
import urllib.request
import urllib.error
from itertools import permutations

API_URL = "http://127.0.0.1:8000/optimize-route"

DATA_FILE = "data/network_metrics.csv"

WEIGHTS = {
    "cost": 0.33,
    "latency": 0.34,
    "reliability": 0.33
}


def send_request(source, destination):
    payload = {
        "source_region": source,
        "destination_region": destination,
        "volume_gb": 500,
        "weights": WEIGHTS
    }

    request = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read().decode("utf-8"))

    except urllib.error.HTTPError as error:
        return {"error": f"HTTP {error.code}: {error.read().decode()}"}

    except Exception as error:
        return {"error": str(error)}


# Read all regions from network metrics
with open(DATA_FILE, newline="", encoding="utf-8") as file:
    rows = list(csv.DictReader(file))

regions = sorted({
    row["source_region"] for row in rows
} | {
    row["destination_region"] for row in rows
})

direct_links = {
    (row["source_region"], row["destination_region"])
    for row in rows
}

pairs = list(permutations(regions, 2))

results = []
proxy_wins = 0
direct_wins = 0
failed = 0

print(f"\nRegions found: {len(regions)}")
print(f"Scenarios to test: {len(pairs)}")
print("\nStarting tests...\n")

for index, (source, destination) in enumerate(pairs, 1):

    data = send_request(source, destination)

    if "error" in data:
        failed += 1
        print(f"[{index}/{len(pairs)}] {source} -> {destination}: ERROR")
        continue

    optimization = data.get("optimization", {})
    best = optimization.get("best_route") or {}
    ranked = optimization.get("ranked_routes", [])

    if not best:
        failed += 1
        print(f"[{index}/{len(pairs)}] {source} -> {destination}: NO WINNER")
        continue

    route_type = best.get("type", best.get("route_type", "unknown"))
    route_id = best.get("route_id", "unknown")

    if str(route_type).lower() == "proxy":
        proxy_wins += 1
    elif str(route_type).lower() == "direct":
        direct_wins += 1

    has_direct = (source, destination) in direct_links

    congestion_adjustments = []

    for evaluation in data.get("evaluations", []):
        for hop in evaluation.get("hops", []):
            adjustment = hop.get("congestion_adjustment_pct", 0)
            if adjustment and adjustment > 0:
                congestion_adjustments.append(adjustment)

    print(
        f"[{index}/{len(pairs)}] "
        f"{source} -> {destination} | "
        f"Direct: {has_direct} | "
        f"Winner: {route_type} ({route_id}) | "
        f"Candidates: {data.get('candidate_routes', 0)}"
    )

    results.append({
        "source": source,
        "destination": destination,
        "direct_link_exists": has_direct,
        "candidate_routes": data.get("candidate_routes", 0),
        "winner_type": route_type,
        "winner_id": route_id,
        "best_route": best,
        "ranked_routes": ranked,
        "congestion_adjustments": congestion_adjustments,
        "full_response": data
    })


# Save detailed results
with open("scenario_test_results.json", "w", encoding="utf-8") as file:
    json.dump(results, file, indent=2)

# Save a compact summary
with open("scenario_test_summary.csv", "w", newline="", encoding="utf-8") as file:
    writer = csv.writer(file)

    writer.writerow([
        "Source",
        "Destination",
        "Direct Link",
        "Candidates",
        "Winner Type",
        "Winner ID"
    ])

    for result in results:
        writer.writerow([
            result["source"],
            result["destination"],
            result["direct_link_exists"],
            result["candidate_routes"],
            result["winner_type"],
            result["winner_id"]
        ])


print("\n========== TEST SUMMARY ==========")
print(f"Total scenarios: {len(pairs)}")
print(f"Successful scenarios: {len(results)}")
print(f"Direct route winners: {direct_wins}")
print(f"Proxy route winners: {proxy_wins}")
print(f"Failed / unavailable: {failed}")
print("==================================")

print("\nFiles created:")
print("- scenario_test_results.json")
print("- scenario_test_summary.csv")
