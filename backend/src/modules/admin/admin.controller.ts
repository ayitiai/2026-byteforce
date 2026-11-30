import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequireAal2 } from '../../common/decorators/require-aal2.decorator';
import { AuthGuard } from '../../common/guard/auth.guard';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AdminListQueryDto } from './dto/admin-list-query.dto';
import { AdminUserListQueryDto } from './dto/admin-user-list-query.dto';
import { AdminService } from './admin.service';
import type { AuthenticatedUser } from '../auth/interface/authenticated.interface';

@Controller('api/v1/admin')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @UseGuards(MfaGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('users:read')
  listUsers(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminUserListQueryDto) {
    return this.adminService.listUsers(user.id, query);
  }

  @Get('users/:id')
  @UseGuards(MfaGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('users:read')
  getUser(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getUser(user.id, id);
  }

  @Get('corpora')
  @Roles('admin', 'ai_engineer', 'data_manager', 'legal_expert')
  @Permissions('datasets:read')
  listCorpora(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminListQueryDto) {
    return this.adminService.listCorpora(user.id, query);
  }

  @Get('legal-sources')
  @Roles('admin', 'ai_engineer', 'data_manager', 'legal_expert')
  @Permissions('legal:read')
  listLegalSources(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminListQueryDto) {
    return this.adminService.listLegalSources(user.id, query);
  }

  @Get('metrics/overview')
  @Roles('admin', 'ai_engineer', 'data_manager', 'legal_expert')
  @Permissions('dashboard:read')
  getOverviewMetrics() {
    return this.adminService.getOverviewMetrics();
  }

  @Get('metrics/analytics')
  @Roles('admin', 'ai_engineer', 'data_manager', 'legal_expert')
  @Permissions('dashboard:read')
  getAnalyticsMetrics() {
    return this.adminService.getAnalyticsMetrics();
  }

  @Get('activity')
  @Roles('admin', 'ai_engineer', 'data_manager', 'legal_expert')
  @Permissions('dashboard:read')
  listActivity(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminListQueryDto) {
    return this.adminService.listActivity(user.id, query);
  }

  @Get('audit-logs')
  @UseGuards(MfaGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('security:read')
  listAuditLogs(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminListQueryDto) {
    return this.adminService.listAuditLogs(user.id, query);
  }
}
