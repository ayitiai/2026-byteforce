import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
} from "typeorm";

@Entity('legal_action_step')
@Index('IDX_legal_action_step_analysis_id', ['legalAnalysisId'])
@Index('IDX_legal_action_step_status', ['status'])
export class LegalActionStep {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid' })
    legalAnalysisId: string;

    @Column()
    stepNumber: number;

    @Column('text')
    description: string;

    @Column()
    status: 'in_progress' | 'completed' | 'cancelled';

    @Column({ type: 'timestamp with time zone', nullable: true })
    completedAt: Date | null;

    @Column({ type: 'timestamp with time zone', default: 'CURRENT_TIMESTAMP' })
    createdAt: Date;
}
