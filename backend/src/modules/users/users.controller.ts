import { Get, Body, Patch, Param, Delete, ParseUUIDPipe } from "@nestjs/common";
import { AuthGuard } from "../../common/guard/auth.guard";
import { RolesGuard } from "../../common/guard/roles.guard";
import { UseGuards } from "@nestjs/common";
import { Controller } from "@nestjs/common";
import { MfaGuard } from "../../common/guard/mfa.guard";
import { Permissions } from "../../common/decorators/permissions.decorator";
import { RequireAal2 } from "../../common/decorators/require-aal2.decorator";
import { PermissionsGuard } from "../../common/guard/permissions.guard";
import { UsersService } from "./users.service";
import { Roles } from "../../common/decorators/roles.decorator";
import type { AuthenticatedUser } from "../auth/interface/authenticated.interface";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { UpdateUserDto } from "./dto/update-user.dto";
@Controller('users')
@UseGuards(AuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateUserDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Get()
  @UseGuards(MfaGuard, PermissionsGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('users:list')
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @UseGuards(MfaGuard, PermissionsGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('users:read')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findById(id);
  }

  @Delete(':id')
  @UseGuards(MfaGuard, PermissionsGuard)
  @RequireAal2()
  @Roles('admin')
  @Permissions('users:delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.remove(id);
  }
}
