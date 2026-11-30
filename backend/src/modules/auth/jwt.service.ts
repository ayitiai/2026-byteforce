import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService as NestJwtService } from "@nestjs/jwt";
import { JwtInterface } from "./interfaces/jwt.interface";
import { ConfigService } from "@nestjs/config";
@Injectable()
export class JwtServices {
    constructor(private readonly jwtservice: NestJwtService,
        private readonly configservice: ConfigService
    ) { }

    async generateAccessToken(payload: JwtInterface): Promise<string> {
        return this.jwtservice.signAsync(payload, {
            secret: this.configservice.getOrThrow<string>(
                'JWT_ACCESS_SECRET'
            ),
            expiresIn: '15m',
            algorithm: 'HS256'
        });
    }

    async generateRefreshToken(payload: JwtInterface): Promise<string> {
        return this.jwtservice.signAsync(payload, {
            secret: this.configservice.getOrThrow<string>(
                'JWT_REFRESH_SECRET',
            ),
            expiresIn: '7d',
            algorithm: 'HS256'
        });
    }

    async verifyAccessToken(token: string): Promise<JwtInterface>{
        try{
            return await this.jwtservice.verifyAsync<JwtInterface>(
                token,
                {
                    secret: this.configservice.getOrThrow<string>(
                        'JWT_ACCESS_SECRET',
                    ),
                    algorithms: ['HS256']
                },
            );

        }catch{
                throw new UnauthorizedException(`Invalid access token`);
            }
    }

    async verifyRefreshToken(token: string): Promise<JwtInterface>{
        try{
            return await this.jwtservice.verifyAsync<JwtInterface>(
                token,
                {
                    secret: this.configservice.getOrThrow<string>(
                        'JWT_REFRESH_SECRET',
                    ),
                    algorithms: ['HS256'],
                },
            );
        } catch{
            throw new UnauthorizedException(`Invalid refresh token`);
        }
    }
}
