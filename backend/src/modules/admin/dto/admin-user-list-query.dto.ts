import { IsIn, IsOptional } from 'class-validator';
import { AdminListQueryDto } from './admin-list-query.dto';

const USER_STATUSES = ['active', 'invited', 'suspended'] as const;

export class AdminUserListQueryDto extends AdminListQueryDto {
  @IsOptional()
  @IsIn(USER_STATUSES)
  declare status?: (typeof USER_STATUSES)[number];
}
