from fastapi import APIRouter, HTTPException, status
from app.core.config import get_settings
from app.schemas.schemas import ModelInfoResponse
from app.services.inference_service import get_process_memory_mb, inference_service

router = APIRouter(prefix="/api/v1/model-info", tags=["Model"])


@router.get("", response_model=ModelInfoResponse, summary="Get trained model metadata and evaluation")
def get_model_info() -> ModelInfoResponse:
    if not inference_service.is_loaded and not inference_service.load():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Trained model artifacts are unavailable.",
        )

    rep = inference_service.evaluation_report
    settings = get_settings()
    return ModelInfoResponse(
        model_name=rep.get("model_name", "SignBridgeCNN"),
        model_version=rep.get("model_version", "1.0.0"),
        dataset_source=rep.get(
            "dataset_source",
            "https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset",
        ),
        dataset_license=rep.get("dataset_license", "Apache-2.0"),
        num_classes=len(inference_service.classes),
        classes=inference_service.classes,
        input_shape=rep.get("input_shape", [1, 3, inference_service.input_size, inference_service.input_size]),
        parameter_count=int(rep.get("parameter_count", 0)),
        onnx_file_size_bytes=int(rep.get("onnx_file_size_bytes", 0)),
        avg_inference_ms_per_image=float(rep.get("avg_inference_ms_per_image", 0.0)),
        confidence_threshold=settings.confidence_threshold,
        memory_rss_mb=get_process_memory_mb(),
        evaluation=rep,
    )
