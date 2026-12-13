from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.database.session import Base, engine
from app.models.recognition_session import RecognitionSession  # noqa: F401
from app.services.inference_service import inference_service
from app.api.routes.health import router as health_router
from app.api.routes.model_info import router as model_info_router
from app.api.routes.predict import router as predict_router
from app.api.routes.sessions import router as sessions_router
from app.api.routes.analytics import router as analytics_router
from app.api.routes.learning import router as learning_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    inference_service.load()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "SignBridge AI backend for Indian Sign Language (ISL) alphabet recognition, "
            "model telemetry, session history, and analytics."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health_router)
    app.include_router(model_info_router)
    app.include_router(predict_router)
    app.include_router(sessions_router)
    app.include_router(analytics_router)
    app.include_router(learning_router)

    return app


app = create_app()
