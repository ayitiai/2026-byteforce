# AI.3B — Legal document lifecycle

```mermaid
stateDiagram-v2
  [*] --> DISCOVERED
  DISCOVERED --> ACQUIRED
  ACQUIRED --> PROVENANCE_PENDING
  PROVENANCE_PENDING --> PROVENANCE_VERIFIED: exact-file evidence + reviewer
  PROVENANCE_VERIFIED --> LEGAL_REVIEW_PENDING
  LEGAL_REVIEW_PENDING --> LEGAL_VERIFIED: applicability approved as in force
  LEGAL_VERIFIED --> EXTRACTION_PENDING
  EXTRACTION_PENDING --> EXTRACTION_REVIEW: extraction/OCR complete
  EXTRACTION_REVIEW --> CHUNK_REVIEW: segmentation complete
  CHUNK_REVIEW --> RAG_ELIGIBLE: all hash-bound gates approved
  DISCOVERED --> REJECTED
  ACQUIRED --> ON_HOLD
  PROVENANCE_PENDING --> REJECTED
  LEGAL_REVIEW_PENDING --> ON_HOLD
  EXTRACTION_PENDING --> ON_HOLD
  CHUNK_REVIEW --> REJECTED
  RAG_ELIGIBLE --> ON_HOLD
  RAG_ELIGIBLE --> REJECTED
```

Each intermediate stage can also move to `ON_HOLD` or `REJECTED`; those are terminal in this v1 transition function. Resume/re-review needs a new explicit workflow decision rather than silently reopening a record. `REJECTED` and `ON_HOLD` are never retrieval eligible.

The executable transition table and checks are in `ai-engine/app/legal_metadata/lifecycle.py`. A transition cannot skip a state. Provenance verification proves the identity/evidence of one acquired file only; it does not establish authenticity, current legal effect, extraction quality, or RAG eligibility. `LEGAL_VERIFIED` requires an approved legal review explicitly asserting `in_force`. The final gate delegates to the complete metadata validator, including exact-hash evidence at legal, extraction, chunk, and eligibility decisions.

No actual legal decision is created by this lifecycle implementation. Human reviewers and source evidence remain required.
