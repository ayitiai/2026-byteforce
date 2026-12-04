from typing import Literal, Union

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictFloat, StrictInt, StrictStr
from typing_extensions import TypeAliasType


JsonValue = TypeAliasType(
    "JsonValue",
    Union[str, int, float, bool, None, list["JsonValue"], dict[str, "JsonValue"]],
)


class StrictContract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class AnswerFilters(StrictContract):
    document_type: list[StrictStr] | None = None
    legal_status: list[StrictStr] | None = None
    date_range: "DateRange | None" = None


class DateRange(StrictContract):
    from_date: StrictStr | None = Field(default=None, alias="from")
    to: StrictStr | None = None


class AnswerPreferences(StrictContract):
    # The frontend sends an empty object for ephemeral requests without personalisation.
    response_language: StrictStr | None = None
    style: StrictStr | None = None
    audience: StrictStr | None = None


class AnswerRequest(StrictContract):
    question: StrictStr = Field(min_length=1, max_length=10_000)
    jurisdictions: list[Literal["HT"]] = Field(min_length=1, max_length=4)
    language: Literal["fr", "ht"]
    conversation_id: StrictStr | None = Field(default=None, max_length=128)
    engine: Literal["rag", "pretrained"] | None = None
    search_mode: Literal["global", "targeted"] | None = None
    corpora: list[Literal["CONSTITUTIONAL_RAG", "PENAL_RAG", "GLOBAL_MULTI_CORPUS_RAG"]] | None = Field(default=None, max_length=5)
    filters: AnswerFilters | None = None
    ephemeral: StrictBool | None = None
    preferences: AnswerPreferences | None = None
    # Opaque per-user scope for the answer cache (SHA-256 set by NestJS): a user
    # never receives, nor learns about, another user's cached answer.
    cache_scope: StrictStr | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class AnalyzeRequest(StrictContract):
    query: StrictStr = Field(min_length=1, max_length=10_000)
    # NestJS currently injects HT because the public DTO has no jurisdiction field.
    jurisdiction: Literal["HT"]


class ExplainRequest(StrictContract):
    text: StrictStr = Field(min_length=1, max_length=20_000)
    # NestJS currently injects HT because the public DTO has no jurisdiction field.
    jurisdiction: Literal["HT"]


class CitationReference(StrictContract):
    """Minimal engine-side citation. NestJS owns all display metadata and status."""

    source_id: StrictStr = Field(
        pattern=r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
    )
    relevance_score: StrictFloat | StrictInt | None = Field(default=None, ge=0, le=1)


class ProcessingMetadata(StrictContract):
    retrieval_mode: StrictStr | None = None
    retrieved_documents: StrictInt | None = Field(default=None, ge=0)


class WarningDetail(StrictContract):
    type: StrictStr
    message: StrictStr


class AnswerResponse(StrictContract):
    status: Literal["success", "partial", "error"]
    answer: StrictStr
    jurisdictions: list[Literal["HT"]]
    citations: list[CitationReference]
    limitations: list[StrictStr]
    warnings: list[StrictStr | WarningDetail] | None = None
    request_id: StrictStr | None = None
    engine: Literal["rag", "pretrained"] | None = None
    language: Literal["fr", "ht"] | None = None
    code: StrictStr | None = None
    corpora_used: list[StrictStr] | None = None
    search_mode: Literal["global", "targeted"] | None = None
    processing: ProcessingMetadata | None = None


class AnalyzeResponse(StrictContract):
    case_summary: StrictStr
    possible_qualifications: list[JsonValue]
    scenarios: list[JsonValue]
    limitations: list[StrictStr]
    clarification_questions: list[StrictStr]


class ExplainResponse(StrictContract):
    explanation: StrictStr


class ErrorDetail(StrictContract):
    code: StrictStr
    message: StrictStr | None = None
    request_id: StrictStr | None = None


class ErrorResponse(StrictContract):
    detail: ErrorDetail
