import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/** Text of an answer to read aloud with the Haitian Creole server voice. */
export class SpeakRequestDto {
  @IsString()
  @MinLength(1)
  // Answers are capped at about 150 words; the margin covers warnings read aloud.
  @MaxLength(6000)
  text!: string;

  @IsIn(['ht'])
  language!: 'ht';
}
