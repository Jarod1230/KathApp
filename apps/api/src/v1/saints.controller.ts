import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { EntityDetailResponse, SaintListResponse } from '@kathapp/shared';
import { EntitiesService } from './entities.service';
import { DirectoryService } from './directory.service';
import { RESPONSE_SCHEMAS } from '../openapi/schemas';

@ApiTags('v1-saints')
@Controller('v1/saints')
export class SaintsController {
  constructor(
    private readonly entities: EntitiesService,
    private readonly directory: DirectoryService,
  ) {}

  @Get()
  @ApiQuery({ name: 'locale', required: false, description: 'Content locale' })
  @ApiQuery({ name: 'q', required: false, description: 'Optional substring, any content locale' })
  @ApiQuery({ name: 'limit', required: false, description: 'Clamped (ADR 0004)' })
  @ApiQuery({ name: 'offset', required: false, description: 'Clamped (ADR 0004)' })
  @ApiOkResponse({
    description: 'Published saints, sorted by name, with their published miracle count',
    schema: RESPONSE_SCHEMAS.SaintListResponse,
  })
  list(
    @Query('locale') locale?: string,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<SaintListResponse> {
    return this.directory.listSaints({ locale, q, limit, offset });
  }

  @Get(':id')
  @ApiQuery({ name: 'locale', required: false, description: 'Content locale' })
  @ApiOkResponse({ description: 'Published saint detail',
    schema: RESPONSE_SCHEMAS.EntityDetailResponse,
  })
  @ApiNotFoundResponse({ description: 'Not found, draft, or soft-deleted' })
  getOne(
    @Param('id') id: string,
    @Query('locale') locale?: string,
  ): Promise<EntityDetailResponse> {
    return this.entities.getDetail('saint', id, locale);
  }
}
