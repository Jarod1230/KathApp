import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type {
  EntityDetailResponse,
  MiracleListResponse,
  MiraclePointsResponse,
} from '@kathapp/shared';
import { MIRACLE_POINTS_MAX, SEARCH_DEFAULT_LIMIT, SEARCH_MAX_LIMIT } from '@kathapp/shared';
import { EntitiesService } from './entities.service';
import { DirectoryService } from './directory.service';
import { RESPONSE_SCHEMAS } from '../openapi/schemas';

const FILTER_QUERIES = [
  { name: 'locale', description: 'Content locale' },
  { name: 'q', description: 'Optional substring, matched in any content locale' },
  {
    name: 'standing',
    description:
      'Repeatable or comma-separated: under_examination | approved | cautioned | not_approved | unknown',
  },
  {
    name: 'level',
    description:
      'Repeatable or comma-separated: cause_of_saints | holy_see | diocesan. Narrows `approved` to these approval levels; without `standing` it selects approved miracles of these levels (ADR 0011).',
  },
  { name: 'country', description: 'ISO 3166-1 alpha-2' },
  { name: 'bbox', description: 'west,south,east,north (WGS 84). Malformed values are ignored.' },
] as const;

function ApiFilterQueries(): MethodDecorator {
  return (target, key, descriptor) => {
    for (const q of FILTER_QUERIES) {
      ApiQuery({ name: q.name, required: false, description: q.description })(
        target,
        key,
        descriptor,
      );
    }
  };
}

@ApiTags('v1-miracles')
@Controller('v1/miracles')
export class MiraclesController {
  constructor(
    private readonly entities: EntitiesService,
    private readonly directory: DirectoryService,
  ) {}

  @Get()
  @ApiFilterQueries()
  @ApiQuery({ name: 'hasLocation', required: false, description: 'true | false' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: `Page size, 1-${SEARCH_MAX_LIMIT}, default ${SEARCH_DEFAULT_LIMIT}. Clamped (ADR 0004).`,
  })
  @ApiQuery({ name: 'offset', required: false, description: 'Clamped to >= 0.' })
  @ApiOkResponse({
    description: 'Published miracles with location and current recognition standing (ADR 0006).',
    schema: RESPONSE_SCHEMAS.MiracleListResponse,
  })
  list(
    @Query('locale') locale?: string,
    @Query('q') q?: string,
    @Query('standing') standing?: string | string[],
    @Query('level') level?: string | string[],
    @Query('country') country?: string,
    @Query('bbox') bbox?: string,
    @Query('hasLocation') hasLocation?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<MiracleListResponse> {
    return this.directory.listMiracles({
      locale,
      q,
      standing,
      level,
      country,
      bbox,
      hasLocation,
      limit,
      offset,
    });
  }

  // Declared before ':id', or Nest would route "points" as an id.
  @Get('points')
  @ApiFilterQueries()
  @ApiOkResponse({
    description: `Located published miracles for the map, at most ${MIRACLE_POINTS_MAX}. \`truncated\` says when more exist.`,
    schema: RESPONSE_SCHEMAS.MiraclePointsResponse,
  })
  points(
    @Query('locale') locale?: string,
    @Query('q') q?: string,
    @Query('standing') standing?: string | string[],
    @Query('level') level?: string | string[],
    @Query('country') country?: string,
    @Query('bbox') bbox?: string,
  ): Promise<MiraclePointsResponse> {
    return this.directory.miraclePoints({ locale, q, standing, level, country, bbox });
  }

  @Get(':id')
  @ApiQuery({ name: 'locale', required: false, description: 'Content locale' })
  @ApiOkResponse({ description: 'Published miracle detail',
    schema: RESPONSE_SCHEMAS.EntityDetailResponse,
  })
  @ApiNotFoundResponse({ description: 'Not found, draft, or soft-deleted' })
  getOne(
    @Param('id') id: string,
    @Query('locale') locale?: string,
  ): Promise<EntityDetailResponse> {
    return this.entities.getDetail('miracle', id, locale);
  }
}
