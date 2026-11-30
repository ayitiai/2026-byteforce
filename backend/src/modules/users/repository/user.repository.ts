import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { UserEntity } from "../entities/user.entity";
import { DataSource, Repository } from "typeorm";
@Injectable()
export class UserRepository {
    constructor(
        @InjectRepository(UserEntity)
        private readonly repository: Repository<UserEntity>,
        private datasource: DataSource
    ) { }

    async createUser(data: Partial<UserEntity>): Promise<UserEntity> {
        return this.datasource.transaction(async (manager) => {
            const user = await manager.save(UserEntity, data)
            await manager.save(UserEntity, { ...data, userId: user.id });
            return user;
        });
    }

    async findAll(): Promise<UserEntity[]> {
        return this.repository.find();
    }
    async findByEmail(email: string): Promise<UserEntity | null> {
        return this.repository.findOne({
            where: { email }
        });
    }

    async findById(id: string): Promise<UserEntity | null> {
        return this.repository.findOne({
            where: { id }
        });
    }
    async remove(id: string): Promise<void> {
        await this.repository.delete({ id });
    }

}