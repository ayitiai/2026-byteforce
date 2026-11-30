import { DataSource, IsNull, Repository } from "typeorm";
import { InjectRepository } from "@nestjs/typeorm";
import { Injectable } from "@nestjs/common";
import { LegalCase } from "../entities/legal-case.entity";
import { LegalCaseRevision } from "../entities/legal-case-revision.entity";
import { ILegalCaseReader, ILegalCaseWriter, PaginatedLegalCases } from "../interfaces/legal.interface";

export interface CreateLegalCaseInput {
    userId: string;
    title: string | null;
    description: string;
    category: LegalCase['category'];
    suggestedCategory: LegalCase['suggestedCategory'];
    jurisdiction: LegalCase['jurisdiction'];
    status: LegalCase['status'];
    intakePromptVersion: LegalCase['intakePromptVersion'];
}

@Injectable()
export class LegalCaseRepository implements ILegalCaseReader, ILegalCaseWriter {
    constructor(
        @InjectRepository(LegalCase)
        private readonly legalCaseRepo: Repository<LegalCase>,
        private readonly dataSource: DataSource,
    ) { }

    async createWithRevision(input: CreateLegalCaseInput): Promise<LegalCase> {
        return await this.dataSource.transaction(async (manager) => {
            const legalCase = await manager.save(LegalCase, manager.create(LegalCase, input));
            const revision = manager.create(LegalCaseRevision, {
                legalCaseId: legalCase.id,
                description: legalCase.description,
            });
            await manager.save(LegalCaseRevision, revision);
            return legalCase;
        });
    }

    async findPageByOwner(userId: string, page: number, limit: number): Promise<PaginatedLegalCases> {
        const [items, total] = await this.legalCaseRepo.findAndCount({
            where: { userId, archivedAt: IsNull() },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { items, total };
    }

    async findByIdForOwner(id: string, userId: string): Promise<LegalCase | null> {
        return await this.legalCaseRepo.findOne({
            where: { id, userId },
        });
    }

    async updateForOwner(id: string, userId: string, patch: Partial<LegalCase>): Promise<void> {
        await this.legalCaseRepo.update({ id, userId }, patch);
    }

    async updateDescriptionWithRevision(id: string, userId: string, newDescription: string): Promise<void> {
        await this.dataSource.transaction(async (manager) => {
            const legalCase = await manager.findOne(LegalCase, { where: { id, userId } });
            if (!legalCase) {
                return;
            }
            legalCase.description = newDescription;
            await manager.save(LegalCase, legalCase);
            const revision = manager.create(LegalCaseRevision, {
                legalCaseId: legalCase.id,
                description: newDescription,
            });
            await manager.save(LegalCaseRevision, revision);
        });
    }
}
