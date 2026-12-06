import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AnswerRequestDto {
  @IsString() @MinLength(1) @MaxLength(10000)
  question: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(4) @IsIn(['HT'], { each: true })
  jurisdictions: string[];

  @IsIn(['fr', 'ht'])
  language: 'fr' | 'ht';

  @IsOptional() @IsString() @MaxLength(128)
  conversation_id?: string;

  @IsOptional() @IsIn(['rag', 'pretrained'])
  engine?: 'rag' | 'pretrained';

  @IsOptional() @IsIn(['global', 'targeted'])
  search_mode?: 'global' | 'targeted';

  @IsOptional() @IsArray() @ArrayMaxSize(5) @IsIn(['CONSTITUTIONAL_RAG', 'PENAL_RAG', 'GLOBAL_MULTI_CORPUS_RAG'], { each: true })
  corpora?: string[];

  @IsOptional() @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional() @IsBoolean()
  ephemeral?: boolean;

  @IsOptional() @IsObject()
  preferences?: Record<string, unknown>;

  /** A regeneration asks for a fresh generation: the engine's answer cache is bypassed. Never forwarded to the engine. */
  @IsOptional() @IsBoolean()
  regenerate?: boolean;
}
