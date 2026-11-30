import { describe, expect, it } from 'vitest'
import { inviteUserSchema } from './administration/schemas.js'
import { deploymentSchema, trainingJobSchema } from './ai/schemas.js'

const job = { name: 'Essai', modelId: 'm1', datasetId: 'd1', epochs: 3, learningRate: 0.00002 }

describe('admin form validation', () => {
  it('accepts a complete training job', () => {
    expect(trainingJobSchema.safeParse(job).success).toBe(true)
  })

  it('rejects unusable training parameters', () => {
    for (const change of [{ epochs: 0 }, { epochs: 1.5 }, { epochs: Number.NaN }, { learningRate: 0 }, { modelId: '' }]) {
      expect(trainingJobSchema.safeParse({ ...job, ...change }).success).toBe(false)
    }
  })

  it('requires a target environment to deploy', () => {
    expect(deploymentSchema.safeParse({ modelId: 'm1', version: '1.0', environment: '' }).success).toBe(false)
  })

  it('rejects an invitation without a valid email', () => {
    expect(inviteUserSchema.safeParse({ name: 'Test', email: 'pas-un-courriel', role: 'admin' }).success).toBe(false)
  })
})
