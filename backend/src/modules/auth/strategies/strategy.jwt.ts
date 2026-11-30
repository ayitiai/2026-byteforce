import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { UserRepository } from "../../users/repository/user.repository";
import { JwtInterface } from "../interfaces/jwt.interface";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly userRepo: UserRepository
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET')
    });
  }

  async validate(payload: JwtInterface): Promise<{ id: string; email: string }> {
    const user = await this.userRepo.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException(`User not found!`);
    }
    return {
      id: user.id,
      email: user.email,
    };
  }
}
