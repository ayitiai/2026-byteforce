import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from "typeorm";

@Entity('legal_analysis')
@Index('IDX_legal_analysis_status', ['status'])
@Index('IDX_legal_analysis_created_at', ['createdAt'])
@Index('UQ_legal_analysis_owner_case_idempotency', ['proprietaireId', 'legalCaseId', 'idempotencyKey'], { unique: true })
export class LegalAnalysis {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    status: 'pending' | 'processing' | 'completed' | 'failed';

    @Column({ type: 'uuid' })
    proprietaireId: string;

    @Column({ type: 'uuid' })
    legalCaseId: string;

    @Column()
    modele: string;

    @Column()
    version_prompt: string;

    @Column()
    version_corpus: string;

    @Column({ type: 'timestamp with time zone', nullable: true })
    debut_traitement: Date | null;

    @Column({ type: 'timestamp with time zone', nullable: true })
    fin_traitement: Date | null;

    @Column('text')
    resultat: string;

    @Column('jsonb')
    sources: {
        reference: string;
        titre: string;
        domaine: string;
        confiance: number;
    }[];

    @Column()
    groundingStatus: 'grounded' | 'partially_grounded' | 'ungrounded' | 'pending';

    @Column()
    disclaimer: string;

    @Column({ type: 'varchar', length: 128 })
    idempotencyKey: string;

    @Column('jsonb', { nullable: true })
    missingInformation: {
        items: string[];
        generatedAt: string;
        generatedBy: string;
        informationsAjoutees?: any;
    } | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
