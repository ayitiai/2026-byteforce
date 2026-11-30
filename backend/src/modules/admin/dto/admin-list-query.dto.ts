import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { LegalSourceType } from '../../legal-source/enums/legal-source-type.enum';

const ADMIN_SORT_FIELDS = [
  'id',
  'email',
  'createdAt',
  'firstName',
  'lastName',
  'title',
  'sourceType',
  'verificationStatus',
  'domain',
  'inForce',
] as const;

const ADMIN_STATUSES = [
  'active', 'invited', 'suspended',
  'available', 'empty', 'indexing', 'maintenance', 'unavailable', 'planned',
  'pending', 'changes_requested', 'approved', 'rejected', 'verified', 'unverified',
] as const;

const ADMIN_SOURCE_TYPES = [
  ...Object.values(LegalSourceType),
  // These are offered by the current UI but have no matching database enum value.
  'procedure', 'jurisprudence', 'decision', 'reference',
] as const;

export class AdminListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(ADMIN_SORT_FIELDS)
  sort?: (typeof ADMIN_SORT_FIELDS)[number];

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @IsIn(['ASC', 'DESC'])
  order?: 'ASC' | 'DESC';

  @IsOptional()
  @IsString()
  @MaxLength(50)
  role?: string;

  /** Account lifecycle status stored on the application user profile. */
  @IsOptional()
  @IsIn(ADMIN_STATUSES)
  status?: (typeof ADMIN_STATUSES)[number];

  @IsOptional()
  @IsIn(ADMIN_SOURCE_TYPES)
  @MaxLength(50)
  type?: string;

  /** Admin UI values are verified/unverified; they map to stored verificationStatus. */
  @IsOptional()
  @IsIn(['verified', 'unverified'])
  verification?: 'verified' | 'unverified';
}
