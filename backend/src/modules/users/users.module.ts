import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './entities/user.entity';
import { UserRole } from './entities/user-role.entity';
import { RoleEntity } from './entities/role.entity';
import { UserRepository } from './repository/user.repository';
import { AuthModule } from '../auth/auth.module';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity,UserRole, RoleEntity,]),
   AuthModule,
],
  controllers: [UsersController],
  providers: [UsersService, UserRepository, MfaGuard, PermissionsGuard],
})
export class UsersModule {}
