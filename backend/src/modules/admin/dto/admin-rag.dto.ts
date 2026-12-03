import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export const RAG_CORPORA = ['GLOBAL_MULTI_CORPUS_RAG', 'CONSTITUTIONAL_RAG', 'PENAL_RAG'] as const;
export const EVALUATION_KINDS = ['retrieval', 'answers', 'answers_creole'] as const;

export class RetrievalTestDto {
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  query!: string;

  @IsOptional()
  @IsIn(RAG_CORPORA)
  corpus?: (typeof RAG_CORPORA)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  topK?: number;
}

export class StartEvaluationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsIn(EVALUATION_KINDS)
  kind!: (typeof EVALUATION_KINDS)[number];
}

export class UpdateAiSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  // Ollama model names, e.g. "qwen2.5:3b" or "library/model:tag".
  @Matches(/^[a-zA-Z0-9][\w.\-/:]*$/)
  llmModel?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  temperature?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(8)
  topK?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(200)
  @Max(1500)
  passageChars?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(400)
  @Max(2000)
  firstPassageChars?: number;

  @IsOptional()
  @IsBoolean()
  citationGrounding?: boolean;
}
