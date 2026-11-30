import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { UserEntity } from './entities/user.entity';
import { AuthenticatedUser } from '../auth/interface/authenticated.interface';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRepository } from './repository/user.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UserRepository,
  ) { }

  async findAuthContext(id: string): Promise<AuthenticatedUser> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new UnauthorizedException(`the ${id} not found!`);
    }
    return {
      id: user.id,
      email: user.email,
      roles: user.userRoles.map((ur) => ur.role.code)
    }
  }

  async updateProfile(id: string, dto: UpdateUserDto): Promise<UserEntity | null> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException(`Id not foumnd`);
    }
    return this.userRepository.createUser({
      id: user.id,
      ...dto
    });
  }

  async findAll(): Promise<UserEntity[]> {
    return this.userRepository.findAll();
  }

  async findById(id: string):Promise<UserEntity | null>{
    const userId = await this.userRepository.findById(id);
    if(!userId){
      throw new UnauthorizedException(`User not found!`);
    }
    return userId;
  }

  async remove(id: string): Promise<void> {
    const userId = await this.userRepository.findById(id);
    if (!userId) {
      throw new NotFoundException(`${id} is not found`);
    }
    return this.userRepository.remove(id);
  }

}