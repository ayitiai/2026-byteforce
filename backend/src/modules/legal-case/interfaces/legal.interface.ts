import { LegalCase } from "../entities/legal-case.entity";

export interface PaginatedLegalCases {
    items: LegalCase[];
    total: number;
}

export interface ILegalCaseReader {
    findPageByOwner(userId: string, page: number, limit: number): Promise<PaginatedLegalCases>;
    findByIdForOwner(id: string, userId: string): Promise<LegalCase | null>;
}

export interface ILegalCaseWriter {
    createWithRevision(input: {
        userId: string;
        title: string | null;
        description: string;
        category: LegalCase['category'];
        jurisdiction: LegalCase['jurisdiction'];
        status: LegalCase['status'];
    }): Promise<LegalCase>;
    updateForOwner(id: string, userId: string, patch: Partial<LegalCase>): Promise<void>;
    updateDescriptionWithRevision(id: string, userId: string, newDescription: string): Promise<void>;
}
