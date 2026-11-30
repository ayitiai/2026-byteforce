import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../../common/guard/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interface/authenticated.interface';
import { LegalCaseService } from './legal-case.service';
import { LegalIntakeService } from '../legal-intake/legal-intake.service';
import { CreateLegalCaseDto } from './dto/create-legal-case.dto';
import { UpdateLegalCaseDto } from './dto/update-legal-case.dto';
import { ListLegalCasesQueryDto } from './dto/list-legal-cases.query.dto';
import { IntakeRequestDto } from '../legal-intake/dto/intake-request.dto';
import { LegalJurisdiction } from './enums/legal-jurisdiction.enum';
import { CreateLegalAnalysisRequestDto } from './dto/create-legal-analysis-request.dto';

const INTAKE_JURISDICTION = LegalJurisdiction.HAITI;
const INTAKE_LANGUAGE = 'fr';

@ApiTags('legal-cases')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('legal-cases')
export class LegalCaseController {
  constructor(
    private readonly legalCaseService: LegalCaseService,
    private readonly legalIntakeService: LegalIntakeService,
  ) {}

  /**
   * T-4.4 / T-4.9 — Suggestions IA sans persistance, plafonnées à 10
   * requêtes/min par IP (protection coûts US-048).
   */
  @Post('intake')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: "Suggestions IA à partir d'une description (rien n'est persisté)" })
  intake(@Body() dto: IntakeRequestDto) {
    return this.legalIntakeService.analyze(dto.description, INTAKE_JURISDICTION, INTAKE_LANGUAGE);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Créer un dossier juridique' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() createLegalCaseDto: CreateLegalCaseDto,
  ) {
    return this.legalCaseService.create(user.id, createLegalCaseDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lister mes dossiers (paginé, hors archivés)' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListLegalCasesQueryDto,
  ) {
    return this.legalCaseService.findAll(user.id, query.page, query.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: "Consulter un de mes dossiers" })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.legalCaseService.findOne(id, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier un de mes dossiers' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateLegalCaseDto: UpdateLegalCaseDto,
  ) {
    return this.legalCaseService.update(id, user.id, updateLegalCaseDto);
  }

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archiver un de mes dossiers' })
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.legalCaseService.archive(id, user.id);
  }

  @Post(':id/restore')
  @ApiOperation({ summary: 'Restaurer un de mes dossiers archivés' })
  restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.legalCaseService.restore(id, user.id);
  }

  @Post(':id/analyses')
  @ApiOperation({ summary: 'Demander une analyse juridique (indisponible sans le moteur)' })
  @ApiResponse({ status: 503, description: 'Moteur IA indisponible; aucune analyse créée' })
  async creerAnalyse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) legalCaseId: string,
    @Body() _body: CreateLegalAnalysisRequestDto,
  ) {
    // Vérifier que le dossier appartient à l'utilisateur
    await this.legalCaseService.findOne(legalCaseId, user.id);

    throw new ServiceUnavailableException({
      code: 'ai_engine_unavailable',
      message: 'Aucune analyse n’a été créée : le moteur juridique n’est pas configuré.',
    });
  }
}
