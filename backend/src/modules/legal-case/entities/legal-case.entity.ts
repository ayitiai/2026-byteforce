import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from "typeorm";
import { UserEntity } from "../../users/entities/user.entity";
import { LegalCategory } from "../enums/legal-category.enum";
import { LegalJurisdiction } from "../enums/legal-jurisdiction.enum";
import { LegalCaseStatus } from "../enums/legal-case-status.enum";
import { LegalCaseRevision } from "./legal-case-revision.entity";

@Entity()
@Unique('UQ_legal_case_id_owner', ['id', 'userId'])
@Index('IDX_legal_case_user_id', ['userId'])
@Index('IDX_legal_case_status', ['status'])
@Index('IDX_legal_case_created_at', ['createdAt'])
export class LegalCase {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        name: 'user-id',
        type: 'uuid'
    })
    userId: string;

    @ManyToOne(() => UserEntity, {
        nullable: false,
        onDelete: 'CASCADE'
    })
    @JoinColumn({ name: 'user-id' })
    user: UserEntity;

    @Column({
        name: 'title',
        length: 100,
        type: 'varchar',
        nullable: true
    })
    title: string | null;

    @Column({
        name: 'description',
        type: 'text'
    })
    description: string;

    @Column({
        name: 'category',
        type: 'enum',
        enum: LegalCategory,
        default: LegalCategory.UNCLASSIFIED
    })
    category: LegalCategory;

    @Column({
        name: 'suggestedCategory',
        type: 'enum',
        enum: LegalCategory,
        nullable: true
    })
    suggestedCategory: LegalCategory | null;

    @Column({
        name: 'jurisdiction',
        type: 'enum',
        enum: LegalJurisdiction,
        default: LegalJurisdiction.HAITI
    })
    jurisdiction: LegalJurisdiction;

    @Column({
        name: 'status',
        type: 'enum',
        enum: LegalCaseStatus,
        default: LegalCaseStatus.PENDING
    })
    status: LegalCaseStatus;

    @Column({
        name: 'language',
        length: 10,
        type: 'varchar',
        default: 'fr'
    })
    language: string;

    @Column({
        name: 'urgencyLevel',
        length: 20,
        type: 'varchar',
        nullable: true
    })
    urgencyLevel: string | null;

    @Column({
        name: 'intakePromptVersion',
        length: 50,
        type: 'varchar',
        nullable: true
    })
    intakePromptVersion: string | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updateAt: Date;

    @Column({
        type: 'timestamptz',
        nullable: true
    })
    archivedAt: Date | null;

    @OneToMany(() => LegalCaseRevision, (revision) => revision.legalCase)
    revisions: LegalCaseRevision[];
}
