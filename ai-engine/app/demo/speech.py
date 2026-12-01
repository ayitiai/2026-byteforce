"""Local speech-to-text with faster-whisper (demo).

Audio never leaves the machine. The model is loaded lazily on first use and
runs on CPU with int8 weights. Haitian Creole ("ht") is a Whisper language
code, but its transcription quality must be measured before being claimed.
"""

from __future__ import annotations

import io
import os
from threading import Lock
import time

import anyio

MAX_AUDIO_BYTES = 10 * 1024 * 1024
SUPPORTED_LANGUAGES = {"fr", "ht"}


class SpeechUnavailable(RuntimeError):
    pass


class LocalTranscriber:
    def __init__(self) -> None:
        self._model_size = os.getenv("AI_ENGINE_WHISPER_MODEL", "small")
        self._model = None
        self._lock = Lock()

    @property
    def model_name(self) -> str:
        return f"faster-whisper-{self._model_size}"

    def _load(self):
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is None:
                try:
                    from faster_whisper import WhisperModel
                except ImportError as exc:
                    raise SpeechUnavailable("faster-whisper is not installed") from exc
                try:
                    # Never download during a request: the model must already be cached.
                    self._model = WhisperModel(
                        self._model_size, device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True
                    )
                except Exception as exc:
                    raise SpeechUnavailable("The Whisper model is not available in the local cache") from exc
        return self._model

    def _transcribe_sync(self, audio: bytes, language: str) -> dict:
        model = self._load()
        started = time.perf_counter()
        try:
            segments, info = model.transcribe(io.BytesIO(audio), language=language, beam_size=1, vad_filter=True)
            text = " ".join(segment.text.strip() for segment in segments).strip()
        except Exception as exc:  # undecodable audio, codec errors
            raise ValueError("Audio could not be decoded") from exc
        return {
            "text": text,
            "language": language,
            "duration_seconds": round(float(info.duration), 2),
            "processing_seconds": round(time.perf_counter() - started, 2),
            "model": self.model_name,
        }

    async def transcribe(self, audio: bytes, language: str) -> dict:
        if language not in SUPPORTED_LANGUAGES:
            raise ValueError("Unsupported language")
        if not audio or len(audio) > MAX_AUDIO_BYTES:
            raise ValueError("Audio is empty or too large")
        return await anyio.to_thread.run_sync(self._transcribe_sync, audio, language)
