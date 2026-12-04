import { IsArray, IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

/** Voice conversation session request (same fields as the chat preferences). */
export class VoiceSessionDto {
  @IsIn(['fr', 'ht'])
  language!: 'fr' | 'ht';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  conversation_id?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  jurisdictions?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  engine?: string;

  @IsOptional()
  @IsObject()
  preferences?: Record<string, unknown>;
}
