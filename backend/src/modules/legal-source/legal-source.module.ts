import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { LegalSource } from './entities/legal-source.entity';
import { LegalSourceChunk } from './entities/legal-source-chunk.entity';
import { LegalChunkEmbedding } from './entities/legal-chunk-embedding.entity';
import { LegalSourceImportService } from './import/legal-source-import.service';
import { LEGAL_SOURCE_IMPORT_DATA_SOURCE } from './import/legal-source-import.service';
import { LegalSourceChunkRepository } from './repository/legal-source-chunk.repository';
import { LegalChunkEmbeddingRepository } from './repository/legal-chunk-embedding.repository';
import { LegalSourceService } from './legal-source.service';

@Module({
  imports: [TypeOrmModule.forFeature([LegalSource, LegalSourceChunk, LegalChunkEmbedding])],
  providers: [
    { provide: LEGAL_SOURCE_IMPORT_DATA_SOURCE, useExisting: DataSource },
    LegalSourceChunkRepository,
    LegalChunkEmbeddingRepository,
    LegalSourceService,
    LegalSourceImportService,
  ],
  exports: [LegalSourceChunkRepository, LegalChunkEmbeddingRepository, LegalSourceService, LegalSourceImportService],
})
export class LegalSourceModule {}
