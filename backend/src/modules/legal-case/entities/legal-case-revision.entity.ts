import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { LegalCase } from "./legal-case.entity";

@Entity()
@Index('IDX_legal_case_revision_case_id', ['legalCaseId'])
export class LegalCaseRevision {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        name: 'legal-case-id',
        type: 'uuid'
    })
    legalCaseId: string;

    @ManyToOne(() => LegalCase, (legalCase) => legalCase.revisions, {
        nullable: false,
        onDelete: 'CASCADE'
    })
    @JoinColumn({ name: 'legal-case-id' })
    legalCase: LegalCase;

    @Column({
        name: 'description',
        type: 'text'
    })
    description: string;

    @CreateDateColumn()
    createdAt: Date;
}
