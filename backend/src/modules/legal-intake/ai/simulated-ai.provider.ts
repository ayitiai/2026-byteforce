import { Injectable } from '@nestjs/common';
import { LegalCategory } from '../../legal-case/enums/legal-category.enum';
import type {
  AIProvider,
  AIProviderIntakeInput,
  AIProviderIntakeResult,
} from './ai-provider.interface';

/**
 * T-4.1 — Fournisseur simulé (T-0.5 non tranché côté fournisseur réel).
 * Classification déterministe par mots-clés, sans appel réseau ni coût.
 * Il sera remplacé par un fournisseur réel via l'injection `AI_PROVIDER`
 * sans modifier `LegalIntakeService` ni les tests du service.
 * T-8.3 — Ajout de support créole : mots-clés en créole et note indicatrice.
 */
@Injectable()
export class SimulatedAIProvider implements AIProvider {
  async analyzeIntake(input: AIProviderIntakeInput): Promise<AIProviderIntakeResult> {
    const text = input.description.toLowerCase();
    const language = input.language ?? 'fr';
    const isCreole = language === 'ht';

    const category = this.detectCategory(text, isCreole);
    const summary = this.buildSummary(input.description);
    const title = this.buildTitle(category, input.description);

return {
      suggestedTitle: title,
      suggestedCategory: category,
      confidence: category === LegalCategory.UNCLASSIFIED ? 0.35 : 0.85,
      summary,
      missingInformation: this.missingInformationFor(category, isCreole),
    };
  }

  private detectCategory(text: string, isCreole: boolean): LegalCategory {
    const ruleSets: Array<{ category: LegalCategory; keywords: string[] }> = [
      {
        category: LegalCategory.FAMILY_LAW,
        keywords: isCreole
          ? ['divò', 'gad an', 'pèson alimantè', 'maryi', 'filij']
          : ['divorce', 'garde de', 'pension alimentaire', 'mariage', 'filiation'],
      },
      {
        category: LegalCategory.LABOR_LAW,
        keywords: isCreole
          ? ['patron', 'travay', 'salè', 'eksperyans travay']
          : ['employeur', 'salaire', 'licenciement', 'contrat de travail', 'heures supplementaires', 'patron'],
      },
      {
        category: LegalCategory.REAL_ESTATE_LAW,
        keywords: isCreole
          ? ['lokasyon', 'bale', 'loyer', 'teryen', 'eksplasyon', 'ti wout']
          : ['bailleur', 'locataire', 'loyer', 'terrain', 'expulsion', 'titre de propriete'],
      },
      {
        category: LegalCategory.COMMERCIAL_LAW,
        keywords: isCreole
          ? ['achete', 'vandè', 'faktir', 'livraison', 'komil']
          : ['acheteur', 'vendeur', 'facture', 'livraison', 'commercial', 'societe'],
      },
      {
        category: LegalCategory.ADMINISTRATIVE_LAW,
        keywords: isCreole
          ? ['administrasyon', 'mayè', 'impôt', 'permis', 'servis publyik']
          : ['administration', 'mairie', 'impot', 'permis', 'service public'],
      },
      {
        category: LegalCategory.CRIMINAL_LAW,
        keywords: isCreole
          ? ['vol', 'arestasyon', 'polis', 'plaingi', 'agrèsyon', 'menas']
          : ['vol', 'arrestation', 'police', 'plainte', 'agression', 'menace'],
      },
    ];

    for (const { category, keywords } of ruleSets) {
      if (keywords.some((keyword) => text.includes(keyword))) {
        return category;
      }
    }

    if (text.includes('contrat') || text.includes('promesse de vente')) {
      return LegalCategory.CIVIL_LAW;
    }

    return LegalCategory.UNCLASSIFIED;
  }

  private buildTitle(category: LegalCategory, description: string): string {
    const firstSentence = description.split(/[.!?]/)[0]?.trim() ?? '';
    const seed = firstSentence.length > 0 ? firstSentence : 'Probleme juridique';
    const prefix = {
      [LegalCategory.LABOR_LAW]: 'Probleme de travail : ',
      [LegalCategory.REAL_ESTATE_LAW]: 'Litige immobilier : ',
      [LegalCategory.FAMILY_LAW]: 'Affaire familiale : ',
      [LegalCategory.COMMERCIAL_LAW]: 'Litige commercial : ',
      [LegalCategory.ADMINISTRATIVE_LAW]: 'Affaire administrative : ',
      [LegalCategory.CRIMINAL_LAW]: 'Affaire penale : ',
      [LegalCategory.CIVIL_LAW]: 'Litige civil : ',
      [LegalCategory.OTHER]: 'Dossier juridique : ',
      [LegalCategory.UNCLASSIFIED]: 'Dossier juridique : ',
    }[category];

    const title = `${prefix}${seed}`;
    return title.length > 100 ? title.slice(0, 100) : title;
  }

  private buildSummary(description: string): string {
    const compact = description.replace(/\s+/g, ' ').trim();
    return compact.length > 300 ? `${compact.slice(0, 297)}...` : compact;
  }

  private missingInformationFor(category: LegalCategory, isCreole: boolean): string[] {
    const shared = isCreole
      ? ['Dat ant fakt', 'Documents disponib']
      : ['Dates et lieu des faits', 'Documents disponibles'];
    const specific: Partial<Record<LegalCategory, string[]>> = {
      [LegalCategory.LABOR_LAW]: isCreole
        ? ["Eksistance d'yon contrat travay", 'Montant ak period non paye']
        : ["Existence d'un contrat de travail", 'Montant et periode non payes'],
      [LegalCategory.REAL_ESTATE_LAW]: isCreole
        ? ["Eksistance d'yon bail ecri", "Duree d'occupasyon"]
        : ["Existence d'un bail ecrit", "Duree d'occupation"],
      [LegalCategory.FAMILY_LAW]: isCreole
        ? ['Sitiyasyon matrial', 'Person ak chaj']
        : ['Situation matrimoniale', 'Personnes a charge'],
      [LegalCategory.COMMERCIAL_LAW]: isCreole
        ? ['Kontrat e factur ecri', 'Pati concern']
        : ['Contrat ou facture ecrite', 'Parties concernees'],
      [LegalCategory.ADMINISTRATIVE_LAW]: isCreole
        ? ['Administrasyon concern', 'Reskour deja efekte']
        : ['Administration concernee', 'Recours deja effectues'],
      [LegalCategory.CRIMINAL_LAW]: isCreole
        ? ['Depot plaingi', 'Temoins ant fakt']
        : ['Depot de plainte', 'Temoins des faits'],
    };
    return [...(specific[category] ?? []), ...shared].slice(0, 5);
  }
}