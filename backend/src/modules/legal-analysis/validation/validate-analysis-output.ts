import { AnalysisResultDto } from '../dto/analysis-result.dto';

export interface ValidationResult {
    isValid: boolean;
    dto?: AnalysisResultDto;
    errors: string[];
}

export function validateAnalysisOutput(
    output: any,
): ValidationResult {
    const errors: string[] = [];

    // Vérifier les champs obligatoires
    if (!output?.explication || typeof output.explication !== 'string') {
        errors.push('explication est requis et doit être une chaîne de caractères');
    }

    if (!output?.plan_action || !Array.isArray(output.plan_action)) {
        errors.push('plan_action est requis et doit être un tableau');
    } else {
        output.plan_action.forEach((item: any, index: number) => {
            if (typeof item !== 'string') {
                errors.push(`plan_action[${index}] doit être une chaîne de caractères`);
            }
        });
    }

    if (!output?.risques || !Array.isArray(output.risques)) {
        errors.push('risques est requis et doit être un tableau');
    } else {
        output.risques.forEach((item: any, index: number) => {
            if (typeof item !== 'string') {
                errors.push(`risques[${index}] doit être une chaîne de caractères`);
            }
        });
    }

    if (
        !output?.quand_conseler_avocat ||
        typeof output.quand_conseler_avocat?.besoin !== 'boolean' ||
        typeof output.quand_conseler_avocat?.motif !== 'string'
    ) {
        errors.push(
            'quand_conseler_avocat est requis avec besoin (boolean) et motif (string)',
        );
    }

    if (
        !output?.groundingStatus ||
        !(
            output.groundingStatus === 'grounded' ||
            output.groundingStatus === 'partially_grounded' ||
            output.groundingStatus === 'ungrounded'
        )
    ) {
        errors.push(
            'groundingStatus doit être l\'une des valeurs : grounded, partially_grounded, ungrounded',
        );
    }

    if (!output?.sources || !Array.isArray(output.sources)) {
        errors.push('sources est requis et doit être un tableau');
    } else {
        output.sources.forEach((item: any, index: number) => {
            if (
                !item?.reference ||
                typeof item?.reference !== 'string' ||
                !item?.titre ||
                typeof item?.titre !== 'string' ||
                !item?.domaine ||
                typeof item?.domaine !== 'string' ||
                typeof item?.confiance !== 'number'
            ) {
                errors.push(
                    `sources[${index}] doit avoir référence (string), titre (string), domaine (string) et confiance (number)`,
                );
            }
        });
    }

    if (!output?.disclaimer || typeof output.disclaimer !== 'string') {
        errors.push('disclaimer est requis et doit être une chaîne de caractères');
    }

    if (
        !output?.confidence ||
        typeof output.confidence !== 'number' ||
        output.confidence < 0 ||
        output.confidence > 1
    ) {
        errors.push('confidence doit être un nombre entre 0 et 1');
    }

    if (errors.length > 0) {
        return { isValid: false, errors };
    }

    // Si tout est valide, mapper vers le DTO
    const dto = new AnalysisResultDto();
    dto.explication = output.explication;
    dto.plan_action = output.plan_action;
    dto.risques = output.risques;
    dto.quand_conseler_avocat = output.quand_conseler_avocat;
    dto.groundingStatus = output.groundingStatus;
    dto.disclaimer = output.disclaimer;
    dto.confidence = output.confidence;

    // Mapper sources
    dto.sources = output.sources.map((s: any) => {
        const ref = {
            reference: s.reference,
            titre: s.titre,
            domaine: s.domaine,
            confiance: s.confiance,
        };
        return ref;
    });

    return { isValid: true, errors: [], dto };
}