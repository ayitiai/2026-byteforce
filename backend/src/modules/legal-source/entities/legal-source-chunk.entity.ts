import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
} from "typeorm";
import { LegalSource } from "./legal-source.entity";

@Entity()
@Unique('UQ_legal_source_chunk_source_reference', ['sourceId', 'reference'])
@Index('IDX_legal_source_chunk_source_id', ['sourceId'])
export class LegalSourceChunk {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        name: 'source-id',
        type: 'uuid'
    })
    sourceId: string;

    @ManyToOne(() => LegalSource, (source) => source.chunks, {
        nullable: false,
        onDelete: 'CASCADE'
    })
    @JoinColumn({ name: 'source-id' })
    source: LegalSource;

    @Column({
        name: 'reference',
        type: 'varchar',
        length: 100
    })
    reference: string;

    @Column({
        name: 'content',
        type: 'text'
    })
    content: string;

    @Column({
        name: 'chunkIndex',
        type: 'integer'
    })
    chunkIndex: number;

    @Column({
        name: 'language',
        type: 'varchar',
        length: 10,
        default: 'fr'
    })
    language: string;

    @CreateDateColumn()
    createdAt: Date;
}
