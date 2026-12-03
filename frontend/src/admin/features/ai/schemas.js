import { z } from 'zod'

export const registerModelSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez le nom du modèle.'),
  task: z.string().min(1, 'Choisissez une tâche.'),
  baseModel: z.string().trim().min(2, 'Indiquez le modèle de base.'),
})

export const trainingJobSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez un nom.'),
  modelId: z.string().min(1, 'Choisissez un modèle.'),
  datasetId: z.string().min(1, 'Choisissez un jeu de données.'),
  epochs: z.number({ error: 'Indiquez un nombre.' }).int('Nombre entier attendu.').min(1, 'Minimum 1.').max(100, 'Maximum 100.'),
  learningRate: z.number({ error: 'Indiquez un nombre.' }).positive('Valeur positive attendue.').max(1, 'Maximum 1.'),
})

export const deploymentSchema = z.object({
  modelId: z.string().min(1, 'Choisissez un modèle.'),
  version: z.string().trim().min(1, 'Indiquez la version.'),
  environment: z.string().min(1, 'Choisissez un environnement.'),
})

export const evaluationSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez un nom.').max(100, '100 caractères au maximum.'),
  kind: z.enum(['retrieval', 'answers', 'answers_creole'], { error: 'Choisissez un type de benchmark.' }),
})
