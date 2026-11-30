import { InternalRetrievalResponseV1 } from '../../legal-source/contracts/legal-document-metadata-v1';
import { RetrievalEligibilityService } from '../../legal-source/retrieval-eligibility.service';
import { InternalRetrievalClient, validateInternalRetrievalRequestV1 } from './internal-retrieval.client';

/** Compose private transport and authoritative eligibility checks; this is not wired to a public controller. */
export class RetrievalIntegrationService {
  constructor(
    private readonly client: Pick<InternalRetrievalClient, 'retrieve'>,
    private readonly eligibility: RetrievalEligibilityService,
  ) {}

  async retrieve(request: unknown): Promise<InternalRetrievalResponseV1> {
    const validated = validateInternalRetrievalRequestV1(request);
    const candidates = await this.client.retrieve(validated);
    return this.eligibility.revalidate(candidates, validated.as_of ?? new Date().toISOString().slice(0, 10));
  }
}
