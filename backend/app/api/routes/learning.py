from fastapi import APIRouter
from app.schemas.schemas import SignCatalogResponse
from app.services.isl_catalog import DATASET_LICENSE, DATASET_SOURCE, get_isl_catalog

router = APIRouter(prefix="/api/v1/signs", tags=["Learning Centre"])


@router.get("", response_model=SignCatalogResponse, summary="List supported ISL alphabet signs")
def list_signs() -> SignCatalogResponse:
    items = get_isl_catalog()
    return SignCatalogResponse(
        items=items,
        total=len(items),
        dataset_source=DATASET_SOURCE,
        license=DATASET_LICENSE,
    )
