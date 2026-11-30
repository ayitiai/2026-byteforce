import { Entity, PrimaryColumn, Column, CreateDateColumn, OneToMany } from "typeorm"
import { UserRole } from "./user-role.entity";
@Entity('user')
export class UserEntity {
   @PrimaryColumn('uuid')
   id: string;

   @Column({
      name: 'first-name',
      type: 'varchar',
      length: 150,
      nullable: true
   })
   firstName: string | null;

   @Column({
      name: 'lastName',
      type: 'varchar',
      length: 200,
      nullable: true
   })
   lastName: string | null;

   @Column({unique: true})
   email: string;

   @Column()
   password: string;

   @CreateDateColumn()
   createdAt: Date;

   @Column({ type: 'varchar', length: 20, default: 'active' })
   status: 'active' | 'invited' | 'suspended';

   @Column({ type: 'timestamptz', nullable: true })
   lastActive: Date | null;

   @Column({name: 'UserRole', type: 'varchar'})
   role: string

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  userRoles!: UserRole[];
}
