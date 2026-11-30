import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from "typeorm";
import { LegalJurisdiction } from "../../legal-case/enums/legal-jurisdiction.enum";
import { LegalSourceDomain } from "../enums/legal-source-domain.enum";
import { LegalSourceType } from "../enums/legal-source-type.enum";
import { LegalSourceChunk } from "./legal-source-chunk.entity";

@Entity()
@Index('IDX_legal_source_domain', ['domain'])
@Index('IDX_legal_source_in_force', ['inForce'])
@Index('IDX_legal_source_created_at', ['createdAt'])
export class LegalSource {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        name: 'title',
        type: 'varchar',
        length: 300
    })
    title: string;

    @Column({
        name: 'sourceType',
        type: 'enum',
        enum: LegalSourceType
    })
    sourceType: LegalSourceType;

    @Column({
        name: 'domain',
        type: 'enum',
        enum: LegalSourceDomain
    })
    domain: LegalSourceDomain;

    @Column({
        name: 'jurisdiction',
        type: 'enum',
        enum: LegalJurisdiction,
        default: LegalJurisdiction.HAITI
    })
    jurisdiction: LegalJurisdiction;

    @Column({
        name: 'language',
        type: 'varchar',
        length: 10,
        default: 'fr'
    })
    language: string;

    @Column({
        name: 'version',
        type: 'varchar',
        length: 50,
        nullable: true
    })
    version: string | null;

    @Column({
        name: 'officialUrl',
        type: 'varchar',
        length: 500,
        nullable: true
    })
    officialUrl: string | null;

    @Column({
        name: 'inForce',
        type: 'boolean',
        default: true
    })
    inForce: boolean;

    @Column({
        name: 'publishedAt',
        type: 'date',
        nullable: true
    })
    publishedAt: string | null;

    @Column({
        name: 'effectiveFrom',
        type: 'date',
        nullable: true
    })
    effectiveFrom: string | null;

    @Column({
        name: 'repealedAt',
        type: 'date',
        nullable: true
    })
    repealedAt: string | null;

    @Column({
        name: 'verifiedAt',
        type: 'timestamp with time zone',
        nullable: true
    })
    verifiedAt: Date | null;

    @Column({
        name: 'verifiedBy',
        type: 'varchar',
        length: 100,
        nullable: true
    })
    verifiedBy: string | null;

    @Column({
        name: 'verificationStatus',
        type: 'varchar',
        length: 20,
        default: 'pending'
    })
    verificationStatus: string;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updateAt: Date;

    @OneToMany(() => LegalSourceChunk, (chunk) => chunk.source)
    chunks: LegalSourceChunk[];
}
