import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/guard/auth.guard';
import { AnalyzeRequestDto } from './dto/analyze-request.dto';
import { ExplainRequestDto } from './dto/explain-request.dto';
import { SearchRequestDto } from './dto/search-request.dto';
import { PublicApiService } from './public-api.service';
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
}
