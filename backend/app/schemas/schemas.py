from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

SessionSource = Literal["webcam", "image_upload", "text_builder"]


class TopPrediction(BaseModel):
    label: str
    confidence: float


class PredictionResponse(BaseModel):
    status: Literal["predicted", "uncertain", "no_usable_hand"]
    predicted_label: Optional[str] = None
    confidence: float
    is_uncertain: bool
    threshold: float
    top_predictions: List[TopPrediction]
    message: str
    inference_ms: float
    model_name: str
    model_version: str


class SessionCreate(BaseModel):
    source: SessionSource = Field(default="webcam")
    duration_seconds: float = Field(default=0.0, ge=0.0, le=86400.0)
    total_attempts: int = Field(default=0, ge=0, le=10_000_000)
    confirmed_predictions: int = Field(default=0, ge=0, le=10_000_000)
    uncertain_predictions: int = Field(default=0, ge=0, le=10_000_000)
    letter_counts: Dict[str, int] = Field(default_factory=dict)
    built_text: str = Field(default="", max_length=2000)
    avg_model_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    avg_stability_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    notes: Optional[str] = Field(default=None, max_length=500)

    @field_validator("letter_counts")
    @classmethod
    def validate_letter_counts(cls, value: Dict[str, int]) -> Dict[str, int]:
        cleaned: Dict[str, int] = {}
        for key, cnt in value.items():
            letter = key.strip().upper()
            if len(letter) != 1 or not ("A" <= letter <= "Z"):
                raise ValueError(f"Invalid ISL letter key '{key}'. Must be A-Z.")
            if cnt < 0:
                raise ValueError(f"Count for letter '{letter}' cannot be negative.")
            cleaned[letter] = cnt
        return cleaned


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime
    source: str
    duration_seconds: float
    total_attempts: int
    confirmed_predictions: int
    uncertain_predictions: int
    letter_counts: Dict[str, int]
    built_text: str
    avg_model_confidence: Optional[float] = None
    avg_stability_score: Optional[float] = None
    notes: Optional[str] = None


class SessionListResponse(BaseModel):
    items: List[SessionResponse]
    total: int


class LetterFrequencyItem(BaseModel):
    letter: str
    count: int


class DailyActivityItem(BaseModel):
    date: str
    sessions: int
    total_attempts: int
    confirmed_predictions: int


class AnalyticsResponse(BaseModel):
    total_sessions: int
    total_attempts: int
    confirmed_predictions: int
    uncertain_predictions: int
    most_frequent_letters: List[LetterFrequencyItem]
    daily_activity: List[DailyActivityItem]
    avg_model_confidence: Optional[float] = None
    avg_stability_score: Optional[float] = None
    recent_sessions: List[SessionResponse]


class SignReferenceItem(BaseModel):
    letter: str
    hand_mode: Literal["one_hand", "two_hands"]
    supported: bool
    instruction: str
    reference_image_url: str
    attribution: str


class SignCatalogResponse(BaseModel):
    items: List[SignReferenceItem]
    total: int
    dataset_source: str
    license: str


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    database: str
    model_loaded: bool
    memory_rss_mb: float


class ModelInfoResponse(BaseModel):
    model_name: str
    model_version: str
    dataset_source: str
    dataset_license: str
    num_classes: int
    classes: List[str]
    input_shape: List[int]
    parameter_count: int
    onnx_file_size_bytes: int
    avg_inference_ms_per_image: float
    confidence_threshold: float
    memory_rss_mb: float
    evaluation: Dict[str, Any]
