import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateLegalCaseDto } from './dto/create-legal-case.dto';
import { UpdateLegalCaseDto } from './dto/update-legal-case.dto';
import { LegalCase } from './entities/legal-case.entity';
import { LegalCaseRepository } from './repository/legal-case.repository';
import { LegalCategory } from './enums/legal-category.enum';
import { LegalCaseStatus } from './enums/legal-case-status.enum';
import { LegalJurisdiction } from './enums/legal-jurisdiction.enum';
import { PaginatedLegalCases } from './interfaces/legal.interface';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

@Injectable()
export class LegalCaseService {
  constructor(
    private readonly legalCaseRepository: LegalCaseRepository,
  ) { }

  async create(ownerId: string, dto: CreateLegalCaseDto): Promise<LegalCase> {
    return this.legalCaseRepository.createWithRevision({
      userId: ownerId,
      title: dto.title ?? null,
      description: dto.description,
      category: dto.category ?? LegalCategory.UNCLASSIFIED,
      suggestedCategory: dto.intake?.suggestedCategory ?? null,
      jurisdiction: LegalJurisdiction.HAITI,
      status: LegalCaseStatus.PENDING,
      intakePromptVersion: dto.intake?.promptVersion ?? null,
    });
  }

  async findAll(
    ownerId: string,
    page: number = DEFAULT_PAGE,
    limit: number = DEFAULT_LIMIT,
  ): Promise<PaginatedLegalCases> {
    return this.legalCaseRepository.findPageByOwner(ownerId, page, limit);
  }

  async findOne(id: string, ownerId: string): Promise<LegalCase> {
    const legalCase = await this.legalCaseRepository.findByIdForOwner(id, ownerId);
    if (!legalCase) {
      throw new NotFoundException(`Legal case not found`);
    }
    return legalCase;
  }

  async update(id: string, ownerId: string, dto: UpdateLegalCaseDto): Promise<LegalCase> {
    const legalCase = await this.findOne(id, ownerId);

    const patch: Partial<LegalCase> = {};
    if (dto.title !== undefined) {
      patch.title = dto.title;
    }
    if (dto.category !== undefined) {
      patch.category = dto.category;
    }

    if (dto.description !== undefined && dto.description !== legalCase.description) {
      await this.legalCaseRepository.updateDescriptionWithRevision(
        id,
        ownerId,
        dto.description,
      );
    }

    if (Object.keys(patch).length > 0) {
      await this.legalCaseRepository.updateForOwner(id, ownerId, patch);
    }

    return this.findOne(id, ownerId);
  }

  async archive(id: string, ownerId: string): Promise<LegalCase> {
    const legalCase = await this.findOne(id, ownerId);
    if (legalCase.status === LegalCaseStatus.ARCHIVED) {
      throw new ConflictException(`Legal case is already archived`);
    }
    await this.legalCaseRepository.updateForOwner(id, ownerId, {
      status: LegalCaseStatus.ARCHIVED,
      archivedAt: new Date(),
    });
    return this.findOne(id, ownerId);
  }

  async restore(id: string, ownerId: string): Promise<LegalCase> {
    const legalCase = await this.findOne(id, ownerId);
    if (legalCase.status !== LegalCaseStatus.ARCHIVED) {
      throw new ConflictException(`Legal case is not archived`);
    }
    await this.legalCaseRepository.updateForOwner(id, ownerId, {
      status: LegalCaseStatus.PENDING,
      archivedAt: null,
    });
    return this.findOne(id, ownerId);
  }
}
