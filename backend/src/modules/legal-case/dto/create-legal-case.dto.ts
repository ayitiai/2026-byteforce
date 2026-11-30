import { IsEnum, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { IntakeMetadataDto } from '../../legal-intake/dto/intake-metadata.dto';
import { LegalCategory } from '../enums/legal-category.enum';

export class CreateLegalCaseDto {
    @IsString()
    @MinLength(20)
    @MaxLength(5000)
    description: string;

    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(100)
    title: string;

    @IsOptional()
    @IsEnum(LegalCategory)
    category: LegalCategory;

    @IsOptional()
    @ValidateNested()
    @Type(() => IntakeMetadataDto)
    intake?: IntakeMetadataDto;
}
