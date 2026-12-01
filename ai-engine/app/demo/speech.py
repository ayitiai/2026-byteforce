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


SAMPLE_RATE = 16_000


class SpeechUnavailable(RuntimeError):
    pass


def decode_audio(audio: bytes):
    """Decode any container/codec PyAV supports into 16 kHz mono float32.

    faster-whisper's own decoder passes ``metadata_errors`` to ``av.open``,
    which PyAV 15+ no longer accepts; this equivalent avoids that argument.
    """
    import av
    import numpy as np

    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=SAMPLE_RATE)
    chunks = []
    try:
        with av.open(io.BytesIO(audio), mode="r") as container:
            for frame in container.decode(audio=0):
                for resampled in resampler.resample(frame):
                    chunks.append(resampled.to_ndarray().reshape(-1))
            for resampled in resampler.resample(None):  # flush
                chunks.append(resampled.to_ndarray().reshape(-1))
    except (av.error.FFmpegError, ValueError, IndexError) as exc:
        raise ValueError("Audio could not be decoded") from exc
    if not chunks:
        raise ValueError("Audio contains no samples")
    return np.concatenate(chunks).astype(np.float32) / 32768.0


class LocalTranscriber:
    def __init__(self) -> None:
        self._model_size = os.getenv("AI_ENGINE_WHISPER_MODEL", "small")
        self._model = None
        self._lock = Lock()

    @property
    def model_name(self) -> str:
        # AI_ENGINE_WHISPER_MODEL may be a size ("small") or a local model folder.
        name = os.path.basename(os.path.normpath(self._model_size))
        name = name or self._model_size
        return f"faster-{name}" if name.startswith("whisper") else f"faster-whisper-{name}"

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
        samples = decode_audio(audio)  # ValueError for undecodable audio
        try:
            segments, info = model.transcribe(samples, language=language, beam_size=1, vad_filter=True)
            text = " ".join(segment.text.strip() for segment in segments).strip()
        except Exception as exc:  # engine failure, not a client error
            raise SpeechUnavailable("Transcription failed") from exc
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
