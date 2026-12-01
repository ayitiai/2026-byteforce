import { z } from 'zod'

const MAX_UPLOAD = 50 * 1024 * 1024
export const ACCEPTED_DOCUMENTS = '.pdf,.docx,.txt'

export const datasetSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez un nom.'),
  language: z.string().min(1, 'Choisissez une langue.'),
})

export const documentSchema = z.object({
  title: z.string().trim().min(2, 'Indiquez le titre.'),
  type: z.string().min(1, 'Choisissez un type.'),
  datasetId: z.string().min(1, 'Choisissez un jeu de données.'),
  version: z.string().trim().min(1, 'Indiquez la version.'),
  file: z
    .instanceof(File, { message: 'Choisissez un fichier.' })
    .refine((file) => /\.(pdf|docx|txt)$/i.test(file.name), 'Format accepté : PDF, DOCX ou TXT.')
    .refine((file) => file.size <= MAX_UPLOAD, 'Le fichier dépasse 50 Mo.'),
})

export const ingestionSchema = z.object({
  datasetId: z.string().min(1, 'Choisissez un jeu de données.'),
})

export const retrievalSchema = z.object({
  query: z.string().trim().min(3, 'Saisissez une question.'),
  corpus: z.enum(['GLOBAL_MULTI_CORPUS_RAG', 'CONSTITUTIONAL_RAG', 'PENAL_RAG'], { error: 'Choisissez un corpus.' }),
  topK: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1.').max(20, 'Maximum 20.'),
})

export const reviewSchema = z
  .object({
    decision: z.string().min(1, 'Choisissez une décision.'),
    note: z.string().trim(),
  })
  .refine(({ decision, note }) => decision === 'approved' || note.length >= 5, {
    path: ['note'],
    message: 'Expliquez votre décision.',
  })
