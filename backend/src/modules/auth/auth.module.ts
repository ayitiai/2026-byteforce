import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PasswordService } from '../../common/services/password.service';
import { SupaBaseModule } from '../../supabase/supabase.module';
import { AuthGuard } from '../../common/guard/auth.guard';

@Module({
  imports: [
    SupaBaseModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, PasswordService],

  exports: [AuthService, AuthGuard],
})
export class AuthModule {}
