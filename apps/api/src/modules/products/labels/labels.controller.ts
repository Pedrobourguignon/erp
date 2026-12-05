import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant, CurrentUser } from '../../../common/decorators/tenant.decorator';
import { LabelTemplatesService } from './label-templates.service';
import { LabelPrintService } from './label-print.service';
import { LabelSourcesService } from './label-sources.service';
import { LabelQueueService } from './label-queue.service';
import { CreateLabelTemplateDto, UpdateLabelTemplateDto } from './dto/label-template.dto';
import { LabelItemsQueryDto } from './dto/label-items.dto';
import { LabelSuggestionsDto } from './dto/label-suggestions.dto';
import { AddToLabelQueueDto, RemoveFromLabelQueueDto } from './dto/label-queue.dto';

@ApiTags('Labels')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('labels')
export class LabelsController {
  constructor(
    private readonly templates: LabelTemplatesService,
    private readonly print: LabelPrintService,
    private readonly sources: LabelSourcesService,
    private readonly queueService: LabelQueueService,
  ) {}

  @Get('templates')
  @RequirePermissions('labels:read')
  @ApiOperation({ summary: 'Modelos de etiqueta da empresa (o padrão primeiro)' })
  async findAll(@CurrentTenant() tenantId: string) {
    return { success: true, data: await this.templates.findAll(tenantId) };
  }

  @Get('templates/:id')
  @RequirePermissions('labels:read')
  async findOne(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return { success: true, data: await this.templates.findOne(tenantId, id) };
  }

  @Post('templates')
  @RequirePermissions('labels:manage')
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentTenant() tenantId: string, @Body() dto: CreateLabelTemplateDto) {
    return { success: true, data: await this.templates.create(tenantId, dto) };
  }

  @Patch('templates/:id')
  @RequirePermissions('labels:manage')
  async update(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateLabelTemplateDto,
  ) {
    return { success: true, data: await this.templates.update(tenantId, id, dto) };
  }

  @Delete('templates/:id')
  @RequirePermissions('labels:manage')
  async remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return { success: true, data: await this.templates.remove(tenantId, id) };
  }

  @Post('templates/:id/duplicate')
  @RequirePermissions('labels:manage')
  @HttpCode(HttpStatus.CREATED)
  async duplicate(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return { success: true, data: await this.templates.duplicate(tenantId, id) };
  }

  /** POST because a hand-picked list of up to 500 ids does not fit a query string. */
  @Post('items')
  @RequirePermissions('labels:print')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Linhas a imprimir: dados da etiqueta, estoque sugerido e modelo de cada produto' })
  async items(@CurrentTenant() tenantId: string, @Body() dto: LabelItemsQueryDto) {
    return { success: true, data: await this.print.items(tenantId, dto) };
  }

  @Post('suggestions')
  @RequirePermissions('labels:print')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Produtos que entraram no estoque ou mudaram de preço desde uma data, com a quantidade sugerida' })
  async suggestions(@CurrentTenant() tenantId: string, @Body() dto: LabelSuggestionsDto) {
    return { success: true, data: await this.sources.suggestions(tenantId, dto) };
  }

  @Get('queue')
  @RequirePermissions('labels:print')
  @ApiOperation({ summary: 'Fila de impressão de etiquetas da empresa' })
  async queue(@CurrentTenant() tenantId: string) {
    return { success: true, data: await this.queueService.list(tenantId) };
  }

  @Post('queue')
  @RequirePermissions('labels:print')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Pôr produtos na fila (soma à quantidade que já estava lá)' })
  async addToQueue(
    @CurrentTenant() tenantId: string,
    @CurrentUser() userId: string,
    @Body() dto: AddToLabelQueueDto,
  ) {
    return { success: true, data: await this.queueService.add(tenantId, userId, dto) };
  }

  /** POST: a DELETE with a body is dropped by some proxies. */
  @Post('queue/remove')
  @RequirePermissions('labels:print')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tirar da fila as linhas impressas, ou esvaziar a fila' })
  async removeFromQueue(@CurrentTenant() tenantId: string, @Body() dto: RemoveFromLabelQueueDto) {
    return { success: true, data: await this.queueService.remove(tenantId, dto.keys) };
  }
}
