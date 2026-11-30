import { z } from 'zod'

const days = z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1 jour.').max(3650, 'Maximum 3650 jours.')

export const generalSchema = z.object({
  platformName: z.string().trim().min(2, 'Indiquez un nom.'),
  supportEmail: z.string().trim().email('Adresse courriel invalide.'),
  maintenanceMode: z.boolean(),
})

export const aiSchema = z.object({
  defaultLanguage: z.string().min(1, 'Choisissez une langue.'),
  temperature: z.number({ error: 'Indiquez un nombre.' }).min(0, 'Minimum 0.').max(1, 'Maximum 1.'),
  topK: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1.').max(20, 'Maximum 20.'),
  abstainWithoutSources: z.boolean(),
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
