import { z } from 'zod'

const days = z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1 jour.').max(3650, 'Maximum 3650 jours.')

export const generalSchema = z.object({
  platformName: z.string().trim().min(2, 'Indiquez un nom.'),
  supportEmail: z.string().trim().email('Adresse courriel invalide.'),
  maintenanceMode: z.boolean(),
})

// Runtime settings of the answer engine (PATCH /settings/ai). Abstention without
// sources is always on and deliberately not editable.
export const aiSchema = z
  .object({
    llmModel: z.string().min(1, 'Choisissez un modèle.'),
    temperature: z.number({ error: 'Indiquez un nombre.' }).min(0, 'Minimum 0.').max(1, 'Maximum 1.'),
    topK: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1.').max(8, 'Maximum 8.'),
    firstPassageChars: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(400, 'Minimum 400.').max(2000, 'Maximum 2000.'),
    passageChars: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(200, 'Minimum 200.').max(1500, 'Maximum 1500.'),
    citationGrounding: z.boolean(),
  })
  .refine((values) => values.firstPassageChars >= values.passageChars, {
    message: 'Le premier passage doit être au moins aussi long que les autres.',
    path: ['firstPassageChars'],
  })

export const notificationsSchema = z.object({
  failedJobs: z.boolean(),
  pendingReviews: z.boolean(),
  securityEvents: z.boolean(),
})

export const privacySchema = z.object({
  anonymizeLogs: z.boolean(),
  storeConversations: z.boolean(),
  allowTrainingOnConversations: z.boolean(),
})

export const retentionSchema = z.object({
  conversationsDays: days,
  auditLogsDays: days,
  uploadsDays: days,
})
