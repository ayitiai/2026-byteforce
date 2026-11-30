import { BadRequestException, Injectable, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { LegalAnalysis } from './legal-analysis.entity';
import { LegalActionStep } from './entities/legal-action-step.entity';
import { AnalysisResultDto } from '../legal-analysis/dto/analysis-result.dto';
import { validateAnalysisOutput } from '../legal-analysis/validation/validate-analysis-output';
import { ClarificationRequestDto, ClarificationResponseDto, ClarificationItemDto } from '../legal-analysis/dto/clarification.dto';
import { CreateLegalActionStepDto, LegalActionStepDto, LegalAnalysisStepsResponse, UpdateLegalActionStepDto } from '../legal-analysis/dto/legal-action-step.dto';

@Injectable()
export class LegalAnalysisService {
  constructor(
    @Inject() private readonly dataSource: DataSource,
  ) {}

  /**
   * T-6.4 — Crée une analyse avec gestion d'idempotence.
   * Si une analyse existe déjà avec la même idempotencyKey, on la retourne
   * sans en créer une nouvelle. Empêche les double-clics.
   */
  async creerAnalyseAvecIdempotence(
    proprietaireId: string,
    legalCaseId: string,
    modele: string,
    version_prompt: string,
    version_corpus: string,
    idempotencyKey: string,
  ): Promise<LegalAnalysis | null> {
    if (idempotencyKey.length < 16 || idempotencyKey.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(idempotencyKey)) {
      throw new BadRequestException('Invalid idempotency key');
    }
    const repository = this.dataSource.getRepository(LegalAnalysis);
    const scope = { proprietaireId, legalCaseId, idempotencyKey };
    const existante = await repository.findOne({ where: scope });

    if (existante) {
      // Retourner l'analyse existante (idempotent)
      return existante;
    }

    // Créer une nouvelle analyse
    const analyse = new LegalAnalysis();
    analyse.status = 'pending';
    analyse.proprietaireId = proprietaireId;
    analyse.legalCaseId = legalCaseId;
    analyse.modele = modele;
    analyse.version_prompt = version_prompt;
    analyse.version_corpus = version_corpus;
    analyse.groundingStatus = 'pending';
    analyse.disclaimer = 'Ce résultat est une information juridique générale et ne constitue pas un avis juridiqueContraignant. Consultez un avocat pour des conseils personnalisés.';
    analyse.resultat = '{}';
    analyse.idempotencyKey = idempotencyKey;
    analyse.missingInformation = null;

    try {
      return await repository.save(analyse);
    } catch (error) {
      // PostgreSQL's scoped unique index serializes concurrent duplicate requests.
      if ((error as { code?: string })?.code !== '23505') throw error;
      const concurrente = await repository.findOne({ where: scope });
      if (concurrente) return concurrente;
      throw error;
    }
  }

  /**
   * T-6.3 — Marque une analyse comme en cours de traitement.
   */
  async mettreAJourStatut(
    id: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
  ): Promise<LegalAnalysis | null> {
    await this.dataSource.getRepository(LegalAnalysis).update(id, { status });
    return this.dataSource.getRepository(LegalAnalysis).findOne({ where: { id } });
  }

  /**
   * T-6.3 — Trouve toutes les analyses d'un legal case
   */
  async trouverParLegalCase(legalCaseId: string): Promise<LegalAnalysis[]> {
    return this.dataSource.getRepository(LegalAnalysis).find({
      where: { legalCaseId },
    });
  }

  /**
   * T-6.3 — Trouve la dernière analyse par legal case et statut
   */
  async trouverDernierParLegalCaseAndStatus(
    legalCaseId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
  ): Promise<LegalAnalysis | null> {
    return this.dataSource.getRepository(LegalAnalysis).findOne({
      where: { legalCaseId, status },
    });
  }

  /**
   * T-6.7 — Calcule le groundingStatus à partir des sources d'une analyse.
   * - 'grounded' : toutes les sources ont verificationStatus = 'validated'
   * - 'partially_grounded' : certaines sources ont status 'pending'
   * - 'ungrounded' : aucune source valide ou la liste est vide
   */
  async calculerGroundingStatus(
    sources: Array<{ reference: string; domaine: string; confiance: number }>,
  ): Promise<'grounded' | 'partially_grounded' | 'ungrounded'> {
    if (sources.length === 0) {
      return 'ungrounded';
    }

    // Récupérer les statut de verification de toutes les sources en BDD
    const result = await this.dataSource.query(
      `SELECT "reference", "verificationStatus" FROM "legal_source" WHERE "reference" = ANY($1)`,
      [sources.map((s) => s.reference)],
    );

    const statusMap = new Map<string, string>();
    (result as any[]).forEach((row) => {
      statusMap.set(row.reference, row.verificationStatus);
    });

    // Déterminer le groundingStatus
    let toutValidate = true;
    let somePending = false;

    for (const source of sources) {
      const dbStatus = statusMap.get(source.reference);
      if (!dbStatus) {
        // Source non trouvée en BDD → non validée
        toutValidate = false;
        somePending = false;
      } else if (dbStatus === 'validated') {
        // Source validée en BDD : rien à faire, toutValidate reste true
      } else if (dbStatus === 'pending') {
        somePending = true;
        toutValidate = false;
      } else {
        // Status inconnu ou autre
        toutValidate = false;
        somePending = false;
      }
    }

    if (toutValidate) {
      return 'grounded';
    }
    if (somePending) {
      return 'partially_grounded';
    }
    return 'ungrounded';
  }

  /**
   * T-6.7 / T-8.2 — Valide et assemble le résultat d'analyse final.
   * Applique validateAnalysisOutput, calcule groundingStatus, intègre
   * le missingInformation (clarification utilisateur) et retourne le DTO complet.
   */
  async assemblerResultatFinal(
    output: any,
    sourcesDB: Array<{ reference: string; domaine: string; confiance: number }>,
    analyseId?: string,
  ): Promise<{
    isValid: boolean;
    dto?: AnalysisResultDto;
    groundingStatus: 'grounded' | 'partially_grounded' | 'ungrounded';
    errors?: string[];
    missingInfo: {
        items: string[];
        generatedAt: string;
        generatedBy: string;
        informationsAjoutees?: any;
    } | null;
  }> {
    // 1. Récupérer le missingInfo de l'analyse si ID fourni
    let missingInfo: {
        items: string[];
        generatedAt: string;
        generatedBy: string;
        informationsAjoutees?: any;
    } | null = null;

    if (analyseId) {
      const repository = this.dataSource.getRepository(LegalAnalysis);
      const analysis = await repository.findOne({ where: { id: analyseId } });
      if (analysis?.missingInformation) {
        missingInfo = analysis.missingInformation;
      }
    }

    // 2. Extraire les items de clarification le cas échéant
    // On utilise une variable locale pour éviter les erreurs de narrowing TypeScript
    let clarificationItems: string[] | undefined;
    if (missingInfo !== null && missingInfo !== undefined) {
      clarificationItems = missingInfo.items;
    }

    // 3. Déterminer s'il y a des informations de clarification
    let hasMissingInfo = clarificationItems !== undefined && clarificationItems.length > 0;

    // 4. Intégrer le missingInfo dans le output si présent
    // Cela permet à l'IA ou au schéma de prendre en compte les précisions
    const outputWithContext = hasMissingInfo
      ? { ...output, missingInformation: clarificationItems }
      : output;

    // 3. Validation stricte du schéma
    const validation = validateAnalysisOutput(outputWithContext);
    if (!validation.isValid) {
      return {
        isValid: false,
        errors: validation.errors,
        groundingStatus: 'ungrounded',
        missingInfo: null,
      };
    }

    // 4. Calcul du groundingStatus
    const groundingStatus = await this.calculerGroundingStatus(sourcesDB);

    // 5. Si valide, mapper vers le DTO
    if (validation.isValid) {
      const dto = validation.dto!;
      // S'assurer que le groundingStatus est bien défini
      dto.groundingStatus = groundingStatus;

      return {
        isValid: true,
        dto,
        groundingStatus,
        missingInfo,
      };
    }

    // 6. Cas invalide
    return {
      isValid: false,
      errors: validation.errors,
      groundingStatus: 'ungrounded',
      missingInfo: null,
    };
  }

  /**
   * T-8.1 — Demande de clarification pour une analyse.
   * Marque l'analyse comme nécessitant une clarification et retourne
   * les questions à poser à l'utilisateur.
   */
  async demanderClarification(
    analyseId: string,
  ): Promise<{
    success: boolean;
    analysis?: LegalAnalysis | null;
    questions: string[];
    error?: string;
  }> {
    const repository = this.dataSource.getRepository(LegalAnalysis);
    const analysis = await repository.findOne({ where: { id: analyseId } });

    if (!analysis) {
      return { success: false, analysis: null, questions: [], error: 'Analyse introuvable' };
    }

    // Gérer le cas où missingInformation est null
    if (!analysis.missingInformation) {
      // Pas d'informations manquantes enregistrées, générer des questions
      const questions = this.genererQuestionsClarification(analysis);

      return {
        success: true,
        analysis,
        questions,
        error: undefined,
      };
    }

    if (analysis.missingInformation.items.length > 0) {
      return {
        success: true,
        analysis,
        questions: analysis.missingInformation.items,
        error: undefined,
      };
    }

    // Générer des questions de clarification basées sur l'absence de grounding
    const questions = this.genererQuestionsClarification(analysis);

    return {
      success: true,
      analysis,
      questions,
      error: undefined,
    };
  }

  /**
   * T-8.1 — Met à jour une réponse de clarification.
   * Stocke les informations fournies par l'utilisateur et met à jour
   * le champ missingInformation de l'analyse.
   */
  async mettreAJourClarification(
    analyseId: string,
    reponseUtilisateur: string,
    informationsAjoutees?: any,
  ): Promise<{
    success: boolean;
    analysis?: LegalAnalysis | null;
    error?: string;
  }> {
    const repository = this.dataSource.getRepository(LegalAnalysis);
    const analysis = await repository.findOne({ where: { id: analyseId } });

    if (!analysis) {
      return { success: false, analysis: null, error: 'Analyse introuvable' };
    }

    // Initialiser missingInformation si inexistant
    let missingInfo = analysis.missingInformation;
    if (!missingInfo) {
      missingInfo = { items: [], generatedAt: new Date().toISOString(), generatedBy: 'system' };
    }

    // Ajouter la réponse si elle n'existe pas déjà
    const questionsExistantes = missingInfo.items || [];
    if (!questionsExistantes.includes(reponseUtilisateur) && reponseUtilisateur) {
      questionsExistantes.push(reponseUtilisateur);
    }

    // Mettre à jour l'entité
    missingInfo.items = questionsExistantes;
    missingInfo.generatedAt = new Date().toISOString();

    if (informationsAjoutees) {
      missingInfo.informationsAjoutees = informationsAjoutees;
    }

    await repository.update(analyseId, { missingInformation: missingInfo });

    return {
      success: true,
      analysis: await repository.findOne({ where: { id: analyseId } }),
      error: undefined,
    };
  }

  /**
   * T-8.1 — Génère des questions de clarification par défaut
   * en fonction du statut grounding et des sources disponibles.
   */
  private genererQuestionsClarification(analysis: LegalAnalysis): string[] {
    const questions: string[] = [];

    // Si le grounding n'est pas validé, poser des questions sur les sources
    if (analysis.groundingStatus !== 'grounded') {
      questions.push(
        'Quelles sont les dispositions légales ou articles précisément concernés par votre problème ?',
      );
      questions.push(
        'Avez-vous déjà consulté un avocat ou avez-vous des documents de référence ?',
      );
    }

    // Si les sources sont manquantes ou non validées
    if (!analysis.sources || analysis.sources.length === 0) {
      questions.push(
        'Quelle est la source juridique principale applicable à votre situation ?',
      );
    }

    // Questions générales
    questions.push(
      'Y a-t-il des détails supplémentaires sur votre situation que vous pouvez fournir ?',
    );
    questions.push(
      'Dans quelle juridiction votre problème se situe-t-il (par exemple : Haïti, Québec, France) ?',
    );

    return questions;
  }

/**
   * T-8.4 — Crée une étape de plan d'action pour une analyse.
   * L'étape est initialisée avec le statut 'in_progress'.
   */
  async creerEtapa(
    createStepDto: CreateLegalActionStepDto,
  ): Promise<LegalActionStepDto> {
    const step = new LegalActionStep();
    step.legalAnalysisId = createStepDto.legalAnalysisId;
    step.stepNumber = createStepDto.stepNumber;
    step.description = createStepDto.description;
    step.status = 'in_progress';
    step.completedAt = null;
    step.createdAt = new Date();

    const repository = this.dataSource.getRepository(LegalActionStep);
    const savedStep = await repository.save(step);

    return {
      id: savedStep.id,
      legalAnalysisId: savedStep.legalAnalysisId,
      stepNumber: savedStep.stepNumber,
      description: savedStep.description,
      status: savedStep.status,
      completedAt: savedStep.completedAt as Date | undefined,
      createdAt: savedStep.createdAt,
    } as LegalActionStepDto;
  }

  /**
   * T-8.4 — Récupère toutes les étapes d'une analyse.
   * Tri par numéro d'étape croissant.
   */
  async trouverEtapesParAnalysis(legalAnalysisId: string): Promise<LegalActionStepDto[]> {
    const repository = this.dataSource.getRepository(LegalActionStep);
    const steps = await repository.find({
      where: { legalAnalysisId },
      order: { stepNumber: 'ASC' } as const,
    });

    const mappedSteps = steps.map((step) => ({
      id: step.id,
      legalAnalysisId: step.legalAnalysisId,
      stepNumber: step.stepNumber,
      description: step.description,
      status: step.status,
      completedAt: step.completedAt as Date | undefined,
      createdAt: step.createdAt,
    }));

    return mappedSteps as LegalActionStepDto[];
  }

  /**
   * T-8.4 — Met à jour le statut d'une étape.
   * Passe de 'in_progress' à 'completed' et enregistre le timestamp.
   */
  async mettreAJourEtape(
    stepId: string,
    updateDto: UpdateLegalActionStepDto,
  ): Promise<LegalActionStepDto | null> {
    const repository = this.dataSource.getRepository(LegalActionStep);

    const step = await repository.findOne({ where: { id: stepId } });
    if (!step) {
      return null;
    }

    if (updateDto.status) {
      step.status = updateDto.status;
      if (updateDto.status === 'completed') {
        step.completedAt = new Date();
      } else {
        step.completedAt = null;
      }
    }

    if (updateDto.description !== undefined) {
      step.description = updateDto.description;
    }

    await repository.update(stepId, step);

    return {
      id: step.id,
      legalAnalysisId: step.legalAnalysisId,
      stepNumber: step.stepNumber,
      description: step.description,
      status: step.status,
      completedAt: step.completedAt as Date | undefined,
      createdAt: step.createdAt,
    } as LegalActionStepDto | null;
  }

  /**
   * T-8.4 — Récupère le prochain étape en cours pour une analyse.
   */
  async trouverProchainEtapeEnCours(legalAnalysisId: string): Promise<LegalActionStepDto | null> {
    const repository = this.dataSource.getRepository(LegalActionStep);
    const step = await repository.findOne({
      where: { legalAnalysisId, status: 'in_progress' },
      order: { stepNumber: 'ASC' } as const,
    });

    if (!step) {
      return null;
    }

    return {
      id: step.id,
      legalAnalysisId: step.legalAnalysisId,
      stepNumber: step.stepNumber,
      description: step.description,
      status: step.status,
      completedAt: step.completedAt as Date | undefined,
      createdAt: step.createdAt,
    } as LegalActionStepDto | null;
  }
}
