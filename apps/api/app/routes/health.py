from fastapi import APIRouter

from app import redis_store

router = APIRouter(tags=["system"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Always "ok" when the API runs, because it works without Redis too."""
    return {"status": "ok", "redis": await redis_store.status()}
