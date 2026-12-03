import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/** Text fields sent with the uploaded document (multipart/form-data). */
export class DocumentAnalysisDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  question?: string;

  @IsOptional()
  @IsIn(['fr', 'ht'])
  language?: 'fr' | 'ht';
}
