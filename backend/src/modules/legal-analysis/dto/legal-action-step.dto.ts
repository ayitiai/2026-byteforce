import { IsUUID, IsNumber, IsString, IsEnum, IsOptional, IsNotEmpty } from 'class-validator';
import { Type, Expose } from 'class-transformer';

export class LegalActionStepDto {
    @Expose()
    @IsUUID()
    id: string;

    @Expose()
    @IsUUID()
    legalAnalysisId: string;

    @Expose()
    @IsNumber()
    stepNumber: number;

    @Expose()
    @IsString()
    @IsNotEmpty()
    description: string;

    @Expose()
    @IsEnum(['in_progress', 'completed', 'cancelled'] as const)
    status: 'in_progress' | 'completed' | 'cancelled';

    @Expose()
    @IsOptional()
    @Type(() => Date)
    completedAt?: Date;

    @Expose()
    @Type(() => Date)
    createdAt: Date;
}

export class CreateLegalActionStepDto {
    @Expose()
    @IsUUID()
    legalAnalysisId: string;

    @Expose()
    @IsNumber()
    stepNumber: number;

    @Expose()
    @IsString()
    @IsNotEmpty()
    description: string;
}

export class UpdateLegalActionStepDto {
    @Expose()
    @IsOptional()
    @IsEnum(['in_progress', 'completed', 'cancelled'] as const)
    status?: 'in_progress' | 'completed' | 'cancelled';

    @Expose()
    @IsOptional()
    @IsString()
    description?: string;
}

export class LegalAnalysisStepsResponse {
    @Expose()
    steps: LegalActionStepDto[];

    @Expose()
    @IsNumber()
    total: number;
}