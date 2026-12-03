import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { PublicApiModule } from '../public-api/public-api.module';
import { UserEntity } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminRagService } from './admin-rag.service';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { RolesGuard } from '../../common/guard/roles.guard';

@Module({
  imports: [
    AuthModule,
    PublicApiModule,
    TypeOrmModule.forFeature([UserEntity, LegalSource, AdminAuditLog]),
  ],
  controllers: [AdminController],
  providers: [AdminService, AdminRagService, MfaGuard, PermissionsGuard, RolesGuard],
})
export class AdminModule {}
