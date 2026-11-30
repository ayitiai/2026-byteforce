import { z } from 'zod'

export const inviteUserSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez le nom.'),
  email: z.string().trim().email('Adresse courriel invalide.'),
  role: z.string().min(1, 'Choisissez un rôle.'),
})
