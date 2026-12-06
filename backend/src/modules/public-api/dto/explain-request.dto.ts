import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ExplainRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20_000)
  text: string;

  /** Language of the explanation (demo corpus mode); French by default. */
  @IsOptional()
  @IsIn(['fr', 'ht'])
  language?: 'fr' | 'ht';

  /** Human-readable reference of the text (e.g. "Article 135"), used only to phrase the request. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reference?: string;
}
