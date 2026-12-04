
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from fastapi.middleware.cors import CORSMiddleware

from backend.route_generator import generate_routes
from backend.route_evaluator import evaluate_routes
from backend.route_optimizer import optimize_routes


app = FastAPI(
    title="DataRoute AI",
    description="AI-Assisted Multi-Cloud Traffic Monitoring and Route Optimization",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class RouteRequest(BaseModel):
    source_region: str
    destination_region: str
    volume_gb: float
    weights: dict[str, float]


class TrafficPredictionRequest(BaseModel):
    source_region: str
    destination_region: str


# --------------------------------------------------
# ROOT ENDPOINT
# --------------------------------------------------

@app.get("/")
def root():

    return {
        "message": "DataRoute AI API is running",
        "status": "online"
    }


# --------------------------------------------------
# STANDALONE LSTM PREDICTION
# --------------------------------------------------

@app.post("/predict-traffic")
def predict_traffic_endpoint(request: TrafficPredictionRequest):

    try:

        from backend.traffic_predictor import predict_traffic

        prediction = predict_traffic(
            request.source_region,
            request.destination_region
        )

        return {
            "success": True,
            "prediction": prediction
        }

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Traffic prediction failed: {str(error)}"
        )


# --------------------------------------------------
# COMPLETE ROUTE OPTIMIZATION PIPELINE
# --------------------------------------------------

@app.post("/optimize-route")
def optimize_route(request: RouteRequest):

    try:

        # 1. Generate candidate routes
        routes = generate_routes(
            request.source_region,
            request.destination_region
        )

        if not routes:

            return {
                "available": False,
                "reason": "No candidate routes could be generated"
            }

        # 2. Evaluate all routes.
        #    LSTM predictions are requested per hop.
        #    Shared hops reuse the request-level cache.
        evaluations = evaluate_routes(
            routes,
            request.volume_gb
        )

        # 3. Optimize evaluated routes
        result = optimize_routes(
            evaluations,
            request.weights
        )

        # 4. Return results
        return {
            "success": result["available"],

            "source_region": request.source_region,
            "destination_region": request.destination_region,

            "candidate_routes": len(routes),

            "evaluations": evaluations,

            "optimization": result
        }

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Route optimization failed: {str(error)}"
        )
