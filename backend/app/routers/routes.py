from fastapi import APIRouter, Depends, HTTPException

from app.schemas import RouteRequest, RouteResponse
from app.services.geospatial import GeospatialProviderError, get_geospatial_provider

router = APIRouter(prefix="/routes", tags=["Routes"])


@router.post("/calculate", response_model=RouteResponse)
async def calculate_route(
    payload: RouteRequest,
    provider=Depends(get_geospatial_provider),
):
    try:
        routes = await provider.calculate_routes(
            origin_lat=payload.origin_lat,
            origin_lng=payload.origin_lng,
            destination_lat=payload.destination_lat,
            destination_lng=payload.destination_lng,
            travel_mode=payload.travel_mode,
            alternatives=payload.alternatives,
        )
    except GeospatialProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return RouteResponse(
        provider=provider.name,
        travel_mode=payload.travel_mode,
        routes=routes,
    )
