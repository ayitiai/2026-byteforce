# AI.2B.5 — Real E5 vector persistence

The focused isolated PostgreSQL suite ran with the already cached pinned model `intfloat/multilingual-e5-small`, revision `fd1525a9fd15316a2d503bf26ab031a61d056e98`. Hugging Face and Transformers offline modes were enabled; the model loader uses `local_files_only`, so it did not download weights.

The suite generated passage vectors for synthetic non-legal technical sentences in Haitian Creole, French, and English, then generated a query vector using the model's query prefix. It verified 384 finite normalized values, inserted three vectors, checked the model/revision, preprocessing/chunker metadata and SHA-256 chunk checksum, retrieved a vector and searched exact cosine distance, and read the persisted vector and metadata over a separate PostgreSQL connection. The corresponding language-matched query sentence ranked first. All five focused PostgreSQL tests passed, including extension/type verification, duplicate handling, model-revision separation, invalid dimension/non-finite rejection, missing-chunk FK rejection, exact similarity order, and second-connection durability.

These fixtures are synthetic technical data only. This validates storage and exact similarity mechanics; it is not a legal corpus retrieval-quality evaluation. E2E cleanup left zero embedding rows and removed the synthetic source fixture.
