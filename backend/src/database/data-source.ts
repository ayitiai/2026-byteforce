import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { join } from 'path';
import { UserEntity } from '../modules/users/entities/user.entity';
import { UserRole } from '../modules/users/entities/user-role.entity';
import { RoleEntity } from '../modules/users/entities/role.entity';
import { LegalCase } from '../modules/legal-case/entities/legal-case.entity';
import { LegalCaseRevision } from '../modules/legal-case/entities/legal-case-revision.entity';
import { LegalSource } from '../modules/legal-source/entities/legal-source.entity';
import { LegalSourceChunk } from '../modules/legal-source/entities/legal-source-chunk.entity';
import { LegalChunkEmbedding } from '../modules/legal-source/entities/legal-chunk-embedding.entity';
import { LegalAnalysis } from '../modules/legal-analysis/legal-analysis.entity';
import { LegalActionStep } from '../modules/legal-analysis/entities/legal-action-step.entity';
import { AdminAuditLog } from '../modules/admin/entities/admin-audit-log.entity';
import { postgresConnectionOptions } from './postgres-connection';

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...postgresConnectionOptions(process.env),
  entities: [
    UserEntity,
    UserRole,
    RoleEntity,
    LegalCase,
    LegalCaseRevision,
    LegalSource,
    LegalSourceChunk,
    LegalChunkEmbedding,
    LegalAnalysis,
    LegalActionStep,
    AdminAuditLog,
  ],
  migrations: [join(__dirname, '../migrations/!(*.spec).{ts,js}')],
  synchronize: false,
  logging: false,
  // Keep pgvector installation under the reviewed TypeORM migration. The
  // PostgreSQL driver otherwise attempts CREATE EXTENSION during initialization
  // when it sees a vector column in entity metadata.
  installExtensions: false,
});
