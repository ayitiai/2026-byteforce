import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { LegalJurisdiction } from '../../legal-case/enums/legal-jurisdiction.enum';

export class SearchRequestDto {
  @IsString()
  @MaxLength(500)
  query: string;

  @IsOptional()
  @IsEnum(LegalJurisdiction)
  jurisdiction?: LegalJurisdiction;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @IsIn(['CONSTITUTIONAL_RAG', 'PENAL_RAG', 'GLOBAL_MULTI_CORPUS_RAG'], { each: true })
  corpora?: string[];
}
