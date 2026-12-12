import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { API_VERSION_PREFIX } from '@kathapp/shared';
import { RESPONSE_SCHEMAS } from '../openapi/schemas';

@ApiTags('v1')
@Controller('v1')
export class V1Controller {
  @Get()
  @ApiOkResponse({ description: 'Contract-v1 API root',
    schema: RESPONSE_SCHEMAS.ApiRoot,
  })
  getRoot() {
    return {
      contract: 'v1',
      prefix: API_VERSION_PREFIX,
      endpoints: {
        search: 'GET /v1/search?q=&locale=&type=',
        saintList: 'GET /v1/saints?q=&locale=&limit=&offset=',
        saints: 'GET /v1/saints/:id?locale=',
        miracleList:
          'GET /v1/miracles?q=&locale=&standing=&level=&country=&bbox=&hasLocation=&limit=&offset=',
        miraclePoints: 'GET /v1/miracles/points?q=&locale=&standing=&level=&country=&bbox=',
        miracles: 'GET /v1/miracles/:id?locale=',
        sources: 'GET /v1/sources/:id?locale=',
        authDevLogin: 'POST /v1/auth/dev-login',
        authMe: 'GET /v1/auth/me',
        suggestions: 'GET|POST /v1/suggestions',
        suggestionAccept: 'POST /v1/suggestions/:id/accept',
        suggestionReject: 'POST /v1/suggestions/:id/reject',
      },
      entities: [
        'saint',
        'miracle',
        'source',
        'citation',
        'edge',
        'translation',
        'suggestion',
        'recognition',
      ],
      note: 'Public reads return published entities only; empty DB → empty search / 404 detail. Auth mutations require Bearer JWT. No domain seed data.',
    };
  }
}
