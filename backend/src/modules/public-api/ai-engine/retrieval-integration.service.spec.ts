import { InternalRetrievalResponseV1 } from '../../legal-source/contracts/legal-document-metadata-v1';
import { RetrievalEligibilityService } from '../../legal-source/retrieval-eligibility.service';
import { RetrievalIntegrationService } from './retrieval-integration.service';

describe('RetrievalIntegrationService', () => {
  it('validates request, calls private transport, then revalidates results with the same as-of date', async () => {
    const candidates = { contract_version: 'legal-retrieval/v1' } as InternalRetrievalResponseV1;
    const client = { retrieve: jest.fn().mockResolvedValue(candidates) };
    const verified = { ...candidates, hybrid: [] } as InternalRetrievalResponseV1;
    const eligibility = { revalidate: jest.fn().mockResolvedValue(verified) } as unknown as RetrievalEligibilityService;
    const service = new RetrievalIntegrationService(client, eligibility);
    const request = {
      contract_version: 'legal-retrieval/v1', query: 'synthetic query', language: 'fr', as_of: '2026-11-30',
    };

    await expect(service.retrieve(request)).resolves.toBe(verified);
    expect(client.retrieve).toHaveBeenCalledWith(expect.objectContaining({
      contract_version: 'legal-retrieval/v1', jurisdictions: ['HT'], as_of: '2026-11-30',
    }));
    expect(eligibility.revalidate).toHaveBeenCalledWith(candidates, '2026-11-30');
  });

  it('does not call FastAPI when the request attempts to set eligibility', async () => {
    const client = { retrieve: jest.fn() };
    const eligibility = { revalidate: jest.fn() } as unknown as RetrievalEligibilityService;
    const service = new RetrievalIntegrationService(client, eligibility);
    await expect(service.retrieve({
      contract_version: 'legal-retrieval/v1', query: 'synthetic query', language: 'fr', rag_eligible: true,
    })).rejects.toThrow(TypeError);
    expect(client.retrieve).not.toHaveBeenCalled();
  });
});
