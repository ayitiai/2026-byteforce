from typing import Protocol


class Reranker(Protocol):
    def rerank(self, query: str, passages: list[dict]) -> list[dict]: ...
