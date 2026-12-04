import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Inject, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Query, Req, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/guard/auth.guard';
import { AnalyzeRequestDto } from './dto/analyze-request.dto';
import { ExplainRequestDto } from './dto/explain-request.dto';
import { SearchRequestDto } from './dto/search-request.dto';
import { MAX_AUDIO_BYTES, MAX_DOCUMENT_BYTES, PUBLIC_API_STREAMING, PublicApiService, type PublicApiStreamingOptions, type UploadedDocument } from './public-api.service';
import { DocumentAnalysisDto } from './dto/document-analysis.dto';
import type { AIStreamEvent } from './ai-engine/ai-answer.contract';
import { AnswerRequestDto } from './dto/answer-request.dto';
import { SpeakRequestDto } from './dto/speak-request.dto';
import { VoiceSessionDto } from './dto/voice-session.dto';

/** Id of the user set by AuthGuard (scopes the engine's answer cache). */
function authenticatedUserId(req: Request): string | undefined {
  const id = (req as Request & { user?: { id?: unknown } }).user?.id;
  return typeof id === 'string' && id ? id : undefined;
}

@ApiTags('public-legal-api')
@Controller('api/v1')
export class PublicApiController {
  constructor(
    private readonly publicApi: PublicApiService,
    @Inject(PUBLIC_API_STREAMING) private readonly streaming: PublicApiStreamingOptions,
  ) {}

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
  answers(@Body() request: AnswerRequestDto, @Req() req: Request) {
    return this.publicApi.answer(request, authenticatedUserId(req));
  }

  @Post('answers/stream')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Progressive answer (Server-Sent Events): provisional text, then the validated result' })
  async answersStream(@Body() request: AnswerRequestDto, @Req() req: Request, @Res() res: Response): Promise<void> {
    if (!this.streaming.enabled) {
      throw new NotFoundException({ code: 'streaming_disabled', message: 'Les réponses progressives ne sont pas activées.' });
    }
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), this.streaming.timeoutMs);
    const onClose = () => abort.abort(); // client gone: cancel the engine request
    res.on('close', onClose);
    res.status(HttpStatus.OK).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    const send = (event: AIStreamEvent) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(event.event === 'heartbeat' ? ': keep-alive\n\n' : `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
    };
    try {
      for await (const event of this.publicApi.answerStream(request, abort.signal, authenticatedUserId(req))) {
        if (res.destroyed) break;
        send(event);
      }
    } catch (error) {
      // Headers are already sent: report a safe error event, never a partial answer.
      const body = error instanceof HttpException ? error.getResponse() : undefined;
      const known = typeof body === 'object' && body !== null && 'code' in body && 'message' in body;
      send({
        event: 'error',
        data: known
          ? { code: String((body as { code: unknown }).code), message: String((body as { message: unknown }).message) }
          : { code: 'internal_error', message: 'Une erreur interne a interrompu la réponse. Aucune réponse n’a été retenue.' },
      });
    } finally {
      clearTimeout(timeout);
      res.off('close', onClose);
      if (!res.writableEnded) res.end();
    }
  }

  @Post('voice/speak')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Read an answer aloud (WAV): Creole with Lambbi, French with OpenAI speech; provider keys stay server-side' })
  async speak(@Body() request: SpeakRequestDto, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    const audio = await this.publicApi.speak(request.text, request.language);
    res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store', 'Content-Length': String(audio.length) });
    return new StreamableFile(audio);
  }

  @Post('voice/session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start a voice conversation: transcription, then the regular RAG answer, then the answer read aloud' })
  voiceSession(@Body() request: VoiceSessionDto) {
    return this.publicApi.voiceSession(request.language);
  }

  @Post('documents/analyze')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  // Guards run before interceptors: the upload is parsed only for an authenticated user.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Analyse a PDF/DOCX/TXT/MD document against the legal corpus (processed in memory, never stored)' })
  analyzeDocument(@UploadedFile() file: UploadedDocument | undefined, @Body() body: DocumentAnalysisDto) {
    return this.publicApi.analyzeDocument(file, body);
  }

  @Post('voice/transcribe')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Transcribe a short voice question (Creole: Lambbi; French: OpenAI for the voice conversation, local Whisper otherwise); audio is not stored' })
  async transcribe(@Req() request: Request, @Query('language') language = 'fr', @Query('channel') channel = 'dictation') {
    const audio = await readBody(request, MAX_AUDIO_BYTES);
    return this.publicApi.transcribe(audio, request.headers['content-type'] ?? '', language, channel === 'conversation' ? 'conversation' : 'dictation');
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
