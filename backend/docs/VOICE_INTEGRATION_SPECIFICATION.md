# Voice integration specification and implementation status

## Current state

The Frontend exposes a voice hook and `POST /api/v1/voice/session` client, gated by `VITE_VOICE_ENABLED`. No Backend route or voice provider is present. The control must remain disabled unless a real provider is configured. Do not claim Haitian Creole transcription support without provider evidence and tests.

## Safe target

The Backend should create short-lived provider sessions using server-held credentials and return only a provider session token, expiry, supported locale list and connection details needed by the browser. Never expose provider API keys. Enforce authenticated ownership, short expiry, request throttling, allowed origins and session purpose.

Browser speech recognition/transcription must remain user initiated and editable before send. A microphone permission denial or unsupported browser should leave text chat usable. If audio reaches the Backend, validate codec, duration and size; do not retain audio unless the product has explicit consent and retention policy; never log transcripts/audio by default.

## Status

Not implemented. No provider, transcription, speech synthesis or live voice session was tested.
