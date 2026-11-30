# AI.3F — Dépôt des validations signées

**Décisions appliquées :** A-01 option B, A-02 option C (document `../92_AI_3F_A01_A03_DECISION_OPTIONS.md`).
**Statut de phase :** `AI_3F_BLOCKED_APPROVAL` tant que les validations requises ne sont pas enregistrées.

Ce dossier reçoit les PDF signés par les approbateurs. Il ne contient aujourd'hui aucune validation.

## 1. Procédure

1. L'approbateur remplit sa fiche (`../89_AI_3F_DECISION_FORMS_D01_D08_PREFILLED.md`, ou la fiche D-09 / D-10 du registre 85) dans un document dédié : cases cochées, décision, réserves, justification, preuves examinées, date.
2. Il l'exporte en PDF et le signe **électroniquement**. La signature doit produire un certificat ou une piste d'audit vérifiable ; un nom tapé, une image de signature ou un scan ne suffisent pas.
3. Le PDF signé est déposé ici sous le nom :
   `AAAA-MM-JJ_<décision>_<rôle>_<nom>.pdf`, par exemple `2026-12-05_D-04_R-JUR_cavana-antoine.pdf`.
4. Son empreinte SHA-256 est calculée et reportée dans le champ « Validation traçable » de la fiche, et dans le tableau de suivi :
   `sha256sum <fichier>.pdf` (Git Bash) ou `Get-FileHash -Algorithm SHA256 <fichier>.pdf` (PowerShell).
5. Le dépôt est committé. Le commit atteste seulement le dépôt ; c'est la signature du PDF qui atteste la décision.
6. **Un PDF déposé n'est jamais modifié ni remplacé.** Une correction est un nouveau PDF, qui référence le précédent.

## 2. Contenu obligatoire de chaque PDF

- Identifiant de la décision (D-01 … D-10) et rôle de l'approbateur.
- Version examinée : dossier 81 v1.2, commit `134bfd5`, SHA-256 `70733730721fd06bb03ad3f2dce5faf540a6104a18b0df4b4cb7726e82d9b0c4`.
- Options cochées, décision (`APPROVED`, `APPROVED_WITH_RESERVATIONS`, `NEEDS_REVISION` ou `REJECTED`), réserves, justification, preuves examinées.
- Conflits d'intérêts et cumuls.
- Pour un suppléant (registre 87 §3) : la déclaration écrite et motivée d'indisponibilité du titulaire principal.
- Date et signature électronique.

## 3. Clause d'acceptation (décision A-02)

À inclure dans le **premier** PDF signé de chaque approbateur (R-TECH, R-JUR, R-SEC, R-IA, R-OPS, A-IMPL) :

> Je soussigné(e) [nom], désigné(e) [rôle] dans le registre JP-AI3F-GOV-004 (`87_AI_3F_APPROVER_DESIGNATION_REGISTER.md`), accepte cette mission. Je confirme l'exactitude de mes déclarations de compétence et de qualification, ainsi que de mes conflits d'intérêts et cumuls de rôles, tels qu'ils figurent dans ce registre, ou je les corrige ci-dessous : [corrections éventuelles].

Aucune décision d'un approbateur n'est prise en compte avant ce premier document signé.

## 4. Point ouvert

L'outil de signature électronique n'est pas encore choisi. C'est au responsable du projet de le fixer et de le reporter dans le document 92 (champ « Outil de signature retenu »).
