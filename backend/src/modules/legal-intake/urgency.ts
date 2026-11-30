/**
 * T-4.6 — Détection de base de l'urgence (US-039).
 * Règle déterministe par mots-clés, indépendante du fournisseur IA.
 * Le niveau est indicatif : il ne constitue pas une évaluation juridique.
 */
export type UrgencyLevel = 'high' | 'medium' | 'low';

const HIGH_URGENCY_KEYWORDS = [
  'violence',
  'agression',
  'coups et blessures',
  'menace de mort',
  'enlevement',
  'kidnapping',
  'arrestation',
  'detention',
  'incendie',
];

const MEDIUM_URGENCY_KEYWORDS = [
  'expulsion',
  'expulse',
  'eviction',
  'licenciement',
  'licencie',
  'salaire impaye',
  'pension alimentaire',
  'saisie',
  'refus de payer',
];

export function detectUrgency(description: string): UrgencyLevel {
  const text = description.toLowerCase();

  if (HIGH_URGENCY_KEYWORDS.some((keyword) => text.includes(keyword))) {
    return 'high';
  }
  if (MEDIUM_URGENCY_KEYWORDS.some((keyword) => text.includes(keyword))) {
    return 'medium';
  }
  return 'low';
}

export const URGENCY_NOTE =
  "Niveau d'urgence indicatif, detecte par mots-cles ; ce n'est pas une evaluation juridique.";

export const INTAKE_DISCLAIMER =
  'Informations juridiques generales a titre indicatif. Elles ne constituent pas un avis juridique et ne remplacent pas un avocat.';
