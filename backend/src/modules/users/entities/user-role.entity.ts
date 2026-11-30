import { PrimaryColumn, ManyToOne, JoinColumn, Entity } from "typeorm";
import { UserEntity } from "./user.entity";
import { RoleEntity } from "./role.entity";

@Entity({ name: 'user-role', schema: 'public' })
export class UserRole {
    @PrimaryColumn('uuid', { name: 'user-id' })
    userId: string;

    @PrimaryColumn({
        type: 'varchar',
        length: 50,
        name: 'roleCode'
    })
    code: string;

    @ManyToOne(() => UserEntity, (user) => user.userRoles, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'user-id' })
    user!: UserEntity;

    @ManyToOne(() => RoleEntity, (role) => role.userRoles, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'roleCode' })
    role!: RoleEntity;
}
