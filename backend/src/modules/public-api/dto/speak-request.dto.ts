import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/** Text of an answer to read aloud with the server voice (Creole: Lambbi, French: OpenAI). */
export class SpeakRequestDto {
  @IsString()
  @MinLength(1)
  // Answers are capped at about 150 words; the margin covers warnings read aloud.
  @MaxLength(6000)
  text!: string;

  @IsIn(['fr', 'ht'])
  language!: 'fr' | 'ht';
}
