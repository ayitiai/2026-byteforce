import { IsString, IsArray, IsOptional, IsJSON, IsNotEmpty } from 'class-validator';
import { Type, Expose } from 'class-transformer';

export class ClarificationItemDto {
    @Expose()
    @IsString()
    @IsNotEmpty()
    question: string;

    @Expose()
    @IsString()
    @IsOptional()
    contexte?: string;

    @Expose()
    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    domainesCibles?: string[];
}

export class ClarificationRequestDto {
    @Expose()
    @IsString()
    @IsNotEmpty()
    analyseId: string;

    @Expose()
    @IsJSON()
    @IsOptional()
    reponses?: any;

    @Expose()
    @IsString()
    @IsOptional()
    commentaire?: string;
}

export class ClarificationResponseDto {
    @Expose()
    @IsString()
    @IsNotEmpty()
    analyseId: string;

    @Expose()
    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty()
    questions: string[];

    @Expose()
    @IsString()
    @IsOptional()
    reponseUtilisateur?: string;

    @Expose()
    @IsJSON()
    @IsOptional()
    informationsAjoutees?: any;

    @Expose()
    @IsString()
    @IsOptional()
    statut?: 'en_attente' | 'recu' | 'traite';
}