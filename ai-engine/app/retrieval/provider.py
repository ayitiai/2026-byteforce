from typing import Protocol


class Retriever(Protocol):
    def retrieve(self, query: str, *, jurisdictions: list[str], as_of: str, limit: int) -> list[dict]: ...
