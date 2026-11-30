import {
    PrimaryColumn,
    Column,
    Entity,
    OneToMany
} from "typeorm";
import { UserRole } from "./user-role.entity";
@Entity({ name: 'roles', schema: 'public' })
export class RoleEntity {
    @PrimaryColumn({ type: 'varchar', length: 50 })
    code: string;

    @Column({ length: 100 })
    name: string;

    @Column({ type: 'text', nullable: true })
    description: string;

   @OneToMany(() => UserRole, (userRole) => userRole.role)
userRoles!: UserRole[];
}