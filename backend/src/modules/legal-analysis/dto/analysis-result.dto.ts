import {
    IsString,
    IsArray,
    IsEnum,
    IsNumber,
    IsNotEmpty,
    ValidateNested,
} from 'class-validator';
import { Expose, Type } from 'class-transformer';

export class SourceReference {
    @Expose()
    @IsString()
    @IsNotEmpty()
    reference: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    titre: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    domaine: string;

    @Expose()
    @IsNumber()
    @IsNotEmpty()
    confiance: number;
}

export class AnalysisResultDto {
    @Expose()
    @IsString()
    @IsNotEmpty()
    explication: string;

    @Expose()
    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty()
    plan_action: string[];

    @Expose()
    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty()
    risques: string[];

    @Expose()
    quand_conseler_avocat: { besoin: boolean; motif: string };

    @Expose()
    @IsString()
    groundingStatus: 'grounded' | 'partially_grounded' | 'ungrounded';

    @Expose()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => SourceReference)
    sources: SourceReference[];

    @Expose()
    @IsString()
    @IsNotEmpty()
    disclaimer: string;

    @Expose()
    @IsNumber()
    @IsNotEmpty()
    confidence: number;
}