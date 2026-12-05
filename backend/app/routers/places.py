from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas import PlaceResult, PlaceSearchResponse
from app.services.geospatial import GeospatialProviderError, get_geospatial_provider

router = APIRouter(prefix="/places", tags=["Places"])


@router.get("/search", response_model=PlaceSearchResponse)
async def search_places(
    q: str = Query(..., min_length=2, max_length=200),
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lng: Optional[float] = Query(default=None, ge=-180, le=180),
    limit: int = Query(default=8, ge=1, le=20),
    provider=Depends(get_geospatial_provider),
):
    try:
        results = await provider.search_places(query=q.strip(), lat=lat, lng=lng, limit=limit)
    except GeospatialProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return PlaceSearchResponse(query=q.strip(), provider=provider.name, results=results)


@router.get("/reverse", response_model=PlaceResult)
async def reverse_geocode(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    provider=Depends(get_geospatial_provider),
):
    try:
        return await provider.reverse_geocode(lat=lat, lng=lng)
    except GeospatialProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.get("/nearby", response_model=PlaceSearchResponse)
async def nearby_places(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    category: str = Query(..., min_length=2, max_length=32),
    radius_m: int = Query(default=5000, ge=250, le=25000),
    limit: int = Query(default=12, ge=1, le=25),
    provider=Depends(get_geospatial_provider),
):
    try:
        results = await provider.nearby_places(lat=lat, lng=lng, category=category, radius_m=radius_m, limit=limit)
    except GeospatialProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return PlaceSearchResponse(query=category, provider=provider.name, results=results)
