import io
import math
import os
import struct
import unittest
import wave
from unittest.mock import patch

from app.demo.speech import SAMPLE_RATE, LocalTranscriber, decode_audio


def wav_bytes(seconds=0.5, rate=44_100, channels=2):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(channels)
        out.setsampwidth(2)
        out.setframerate(rate)
        frames = b"".join(
            struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / rate))) * channels
            for i in range(int(seconds * rate))
        )
        out.writeframes(frames)
    return buffer.getvalue()


class DecodeAudioTests(unittest.TestCase):
    def test_resamples_to_16khz_mono_float32(self):
        samples = decode_audio(wav_bytes(seconds=0.5))
        self.assertEqual(str(samples.dtype), "float32")
        self.assertAlmostEqual(len(samples) / SAMPLE_RATE, 0.5, delta=0.05)
        self.assertLessEqual(float(abs(samples).max()), 1.0)

    def test_rejects_data_that_is_not_audio(self):
        with self.assertRaises(ValueError):
            decode_audio(b"not audio at all")


class TranscriberTests(unittest.TestCase):
    def test_model_name_for_a_size_or_a_local_folder(self):
        with patch.dict(os.environ, {"AI_ENGINE_WHISPER_MODEL": "small"}):
            self.assertEqual(LocalTranscriber().model_name, "faster-whisper-small")
        with patch.dict(os.environ, {"AI_ENGINE_WHISPER_MODEL": "C:/models/whisper-small"}):
            self.assertEqual(LocalTranscriber().model_name, "faster-whisper-small")


if __name__ == "__main__":
    unittest.main()
