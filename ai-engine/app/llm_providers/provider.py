from typing import Protocol


class LLMProvider(Protocol):
    def generate_structured(self, *, system_prompt: str, user_prompt: str, response_schema: type) -> object: ...
