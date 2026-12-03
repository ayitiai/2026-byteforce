// Documents analysed by POST /api/v1/documents/analyze (one per question).
export const MAX_FILE_SIZE = 10 * 1024 * 1024
export const ACCEPTED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md']
export const ACCEPTED_FILES = ACCEPTED_EXTENSIONS.map((extension) => `.${extension}`).join(',')
