import { Injectable, ServiceUnavailableException } from '@nestjs/common';

@Injectable()
export class LegalAnalysisWorkerService {

  /**
   * T-6.3 — Déclenche le traitement asynchrone d'une analyse.
   * Met le statut à 'processing', puis après un délai simulé,
   * passe à 'completed' ou 'failed'.
   * @param id L'id de l'analyse LegalAnalysis
   * @param dureeMs Durée simulée du traitement (ms, défaut 5000)
   * @returns La mise à jour de l'analyse
   */
  async demarrerTraitement(_id: string): Promise<never> {
    throw new ServiceUnavailableException({
      code: 'ai_engine_unavailable',
      message: 'Aucun traitement d’analyse juridique réel n’est configuré.',
    });
  }

  /**
   * T-6.3 — Obtient le statut actuel d'une analyse
   */
  async obtenirStatut(_id: string): Promise<never> {
    throw new ServiceUnavailableException({
      code: 'analysis_worker_unavailable',
      message: 'Le statut d’un traitement indisponible ne peut pas être consulté.',
    });
  }
}
