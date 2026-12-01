import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/guard/auth.guard';
import { AnalyzeRequestDto } from './dto/analyze-request.dto';
import { ExplainRequestDto } from './dto/explain-request.dto';
import { SearchRequestDto } from './dto/search-request.dto';
import { MAX_AUDIO_BYTES, PublicApiService } from './public-api.service';
import { AnswerRequestDto } from './dto/answer-request.dto';

@ApiTags('public-legal-api')
@Controller('api/v1')
export class PublicApiController {
  constructor(private readonly publicApi: PublicApiService) {}

  @Get('corpora')
  @ApiOperation({ summary: 'Discover currently searchable legal corpora (not legally verified)' })
  corpora() {
    return this.publicApi.listCorpora();
  }

  @Post('analyze')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Analyze a legal question through the configured AI Engine' })
  analyze(@Body() request: AnalyzeRequestDto) {
    return this.publicApi.analyze(request);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Search currently effective legal passages (not legally verified)' })
  search(@Body() request: SearchRequestDto) {
    return this.publicApi.search(request.query, request);
  }

  @Get('articles/:id')
  @ApiOperation({ summary: 'Retrieve one searchable legal passage by UUID (not legally verified)' })
  getArticle(@Param('id', ParseUUIDPipe) id: string) {
    return this.publicApi.getArticle(id);
  }

  @Post('explain')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Explain legal text through the configured AI Engine' })
  explain(@Body() request: ExplainRequestDto) {
    return this.publicApi.explain(request);
  }

  @Post('answers')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Conversation response through the configured AI Engine' })
  answers(@Body() request: AnswerRequestDto) {
    return this.publicApi.answer(request);
  }

  @Post('voice/transcribe')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Transcribe a short voice question locally (demo mode only; audio is not stored)' })
  async transcribe(@Req() request: Request, @Query('language') language = 'fr') {
    const audio = await readBody(request, MAX_AUDIO_BYTES);
    return this.publicApi.transcribe(audio, request.headers['content-type'] ?? '', language);
  }
}

/** Reads a raw (non-JSON) request body with a hard size limit. */
async function readBody(request: Request, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    size += buffer.length;
    if (size > limit) throw new PayloadTooLargeException('Audio is too large');
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}
