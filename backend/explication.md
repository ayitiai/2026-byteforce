# JuriPredict — Documentation IA (Intelligence Artificielle)

## Vue d'ensemble

Ce document explique l'architecture IA du projet JuriPredict, le fournisseur simulé actuel, et les étapes à suivre pour basculer vers un fournisseur IA réel.

---

## 1. Architecture fournisseur IA

Le projet utilise un pattern **Strategy Pattern** avec injection de dépendances NestJS.

### Composants clés :

| Composant | Fichier | Description |
|---|---|---|
| **Token d'injection** | `src/modules/legal-intake/ai/ai-provider.interface.ts:31` | `AI_PROVIDER = 'AI_PROVIDER'` |
| **Interface** | `src/modules/legal-intake/ai/ai-provider.interface.ts:33-35` | Définit le contrat `analyzeIntake(input)` |
| **Provider simulé** | `src/modules/legal-intake/ai/simulated-ai.provider.ts` | Classification par mots-clés, sans réseau |
| **Service consommateur** | `src/modules/legal-intake/legal-intake.service.ts` | Utilise `@Inject(AI_PROVIDER)`, validation stricte, gestion d'erreur 503 |
| **Module d'enregistrement** | `src/modules/legal-intake/legal-intake.module.ts:8` | `{ provide: AI_PROVIDER, useClass: SimulatedAIProvider }` |

### Interface `AIProvider` :

```typescript
export interface AIProvider {
  analyzeIntake(input: AIProviderIntakeInput): Promise<AIProviderIntakeResult>;
}
```

Les entrées/sorties sont strictement typées :

| Entrée | Sortie |
|---|---|
| `description: string` | `suggestedTitle: string` |
| `jurisdiction: string` | `suggestedCategory: LegalCategory` |
| `language: string` | `confidence: number` |
| `prompt: IntakePromptInfo` | `summary: string` |
| | `missingInformation: string[]` |

---

## 2. Fournisseur simulé actuel (`SimulatedAIProvider`)

Fonctionne **sans aucun appel réseau** ni clé API. Utilise des règles de mots-clés déterministes.

### Catégories détectées par mots-clés :

| Catégorie | Mots-clés exemples |
|---|---|
| `LABOR_LAW` | `employeur`, `salaire`, `licenciement`, `contrat de travail` |
| `REAL_ESTATE_LAW` | `bailleur`, `locataire`, `loyer`, `expulsion` |
| `FAMILY_LAW` | `divorce`, `garde de`, `pension alimentaire`, `mariage` |
| `COMMERCIAL_LAW` | `acheteur`, `vendeur`, `facture`, `livraison` |
| `ADMINISTRATIVE_LAW` | `administration`, `mairie`, `impot`, `permis` |
| `CRIMINAL_LAW` | `vol`, `arrestation`, `police`, `plainte` |
| `CIVIL_LAW` | `contrat`, `promesse de vente` (pattern spécial) |
| `UNCLASSIFIED` | Aucune correspondance trouvée |

### Sortie par défaut :

| Champ | Valeur |
|---|---|
| `confidence` | `0.85` si catégorie reconnue, `0.35` si `UNCLASSIFIED` |
| `missingInformation` | 5 points par catégorie (dates, documents, contrats, etc.) |

**Avantage** : Fonctionne immédiatement, pas de coûts, pas de dépendances externes.

**Limite** : Précision limitée aux mots-clés définis.

---

## 3. Configuration IA ajoutée (`configuration.ts`)

J'ai ajouté une section `ai` dans le fichier de configuration existant `src/config/configuration.ts`.

### Variables d'environnement disponibles :

| Variable | Défaut | Requis pour |
|---|---|---|
| `AI_PROVIDER` | `simulé` | Choisir le fournisseur : `simulé`, `openai`, `anthropic` |
| `AI_API_KEY` | *(vide)* | Clé API fournisseur |
| `AI_ENDPOINT` | *(vide)* | Point de terminaison de l'API |
| `AI_MODEL` | `gpt-4o-mini` | Nom du modèle IA |
| `AI_TIMEOUT_MS` | `30000` | Timeout en millisecondes |
| `AI_MAX_RETRIES` | `3` | Nombre de réessais automatiques |

### Fichier modifié :

- `src/config/configuration.ts` — Section `ai` ajoutée à la configuration globale NestJS

### Utilisation dans le code :

```typescript
// Dans un service ou une classe :
constructor(@Inject(ConfigService) private config: ConfigService) {}

async maMethod() {
  const provider = this.config.get<string>('ai.provider'); // 'simulé' | 'openai' | etc.
  const apiKey = this.config.get<string>('ai.apiKey');
  const model = this.config.get<string>('ai.model'); // 'gpt-4o-mini'
}
```

---

## 4. Étapes à suivre

### Étape 1 : Utilisation actuelle (déjà fonctionnelle)

Le projet tourne avec le fournisseur simulé par défaut. Aucune configuration n'est requise :

```bash
npm run build    # ✅ Passe
npm run test     # ✅ 80/80 tests passent
```

### Étape 2 : Ajouter les clés API (optionnel, pour futur fournisseur)

Définir les variables d'environnement dans un fichier `.env` à la racine du projet :

```
AI_PROVIDER=openai
AI_API_KEY=votre_cle_api_openai
AI_ENDPOINT=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
AI_TIMEOUT_MS=30000
AI_MAX_RETRIES=3
```

> ⚠️ Le fichier `.env` existe déjà avec les credentials Supabase. N'y ajoutez que les variables IA si vous voulez tester le vrai fournisseur.

### Étape 3 : Créer un vrai provider (quand décision T-0.5 validée)

1. **Créer le fichier** `src/modules/legal-intake/ai/openai.provider.ts` (ou `anthropic.provider.ts`) qui implémente l'interface `AIProvider` :

```typescript
import { Injectable } from '@nestjs/common';
import { AIProvider, AIProviderIntakeInput, AIProviderIntakeResult } from './ai-provider.interface';
import { ConfigService } from '@nestjs/config';
import { inject } from '@nestjs/core';

@Injectable()
export class OpenAIAIProvider implements AIProvider {
  private configService = inject(ConfigService);

  async analyzeIntake(input: AIProviderIntakeInput): Promise<AIProviderIntakeResult> {
    const apiKey = this.configService.get<string>('ai.apiKey');
    const endpoint = this.configService.get<string>('ai.endpoint');
    const model = this.configService.get<string>('ai.model');

    // ... appel à l'API OpenAI/Anthropic
    // ... gérer timeouts et retries
  }
}
```

2. **Enregistrer dans le module** `src/modules/legal-intake/legal-intake.module.ts` :

```typescript
// Remplacer SimulatedAIProvider par le vrai provider
{ provide: AI_PROVIDER, useClass: OpenAIAIProvider },
```

3. **Optionnel** : Supprimer la dépendance au simulateur.

### Étape 4 : Tester le basculement

```bash
# Avec les nouvelles variables d'environnement :
AI_PROVIDER=openai AI_API_KEY=votre_cle npm run build
npm run test     # Les tests utilisent toujours SimulatedAIProvider par défaut
```

**Note** : Les tests unitaires utilisent actuellement `SimulatedAIProvider` via l'initialisation du module. Pour tester avec un vrai provider, il faudrait ajuster les mocks ou les tests d'intégration.

---

## 5. Points importants

| Sujet | Détails |
|---|---|
| **Pattern d'injection** | `@Inject(AI_PROVIDER)` dans `LegalIntakeService` — changer de provider ne touche **pas** au service ni aux tests |
| **Gestion d'erreur** | Le service convertit toute exception IA en `503 INTAKE_FAILURE_MESSAGE` sans fuite de détails |
| **Validation stricte** | `validateIntakeOutput` rejette les sorties invalides — considered as provider failure |
| **Coûts contrôlés** | `@Throttle` 10 req/min sur `/intake` (US-048) — le simulateur coûte 0, le vrai devra respecter cette limite |
| **Tracé de version** | `intakePromptVersion` stocké à la confirmation — permet de retracer quelle version de prompt a été utilisée |

---

## 6. Bilan actuel

| État | Statut |
|------|--------|
| Fournisseur simulé | ✅ Actif par défaut, 80/80 tests passent |
| Configuration IA | ✅ Ajoutée dans `configuration.ts` |
| Build | ✅ Passe |
| Passage à vrai provider | ⏳ Décision T-0.5 à valider — architecture prête |
| Variables d'environnement | ✅ Définies, valeurs par défaut présentes |

---

**Pour aller plus loin** : Voir `src/modules/legal-intake/ai/ai-provider.interface.ts` pour le contrat exact, et `src/modules/legal-intake/legal-intake.service.ts` pour la logique de fallback et de validation.