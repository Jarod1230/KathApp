import { Controller, Get, Headers, NotFoundException, Param, Query, Res } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { IMAGE_MIME_TYPES, IMAGE_VARIANTS, type ImageListResponse } from '@kathapp/shared';
import { ImagesService } from './images.service';
import { RESPONSE_SCHEMAS } from '../openapi/schemas';

@ApiTags('v1-images')
@Controller('v1/images')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  @Get()
  @ApiQuery({ name: 'locale', required: false, description: 'Content locale' })
  @ApiQuery({ name: 'limit', required: false, description: 'Clamped (ADR 0004)' })
  @ApiQuery({ name: 'offset', required: false, description: 'Clamped (ADR 0004)' })
  @ApiOkResponse({
    description: 'Published images with creator, license and source, for the credits page (ADR 0007)',
    schema: RESPONSE_SCHEMAS.ImageListResponse,
  })
  list(
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<ImageListResponse> {
    return this.images.listCredits({ locale, limit, offset });
  }

  @Get(':id/:variant')
  @ApiParam({ name: 'variant', enum: [...IMAGE_VARIANTS] })
  @ApiProduces(...IMAGE_MIME_TYPES)
  @ApiOkResponse({
    description: 'The image file. Only for published images of published subjects.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiNotFoundResponse({ description: 'Unknown, unpublished, or its subject is not public' })
  async file(
    @Param('id') id: string,
    @Param('variant') variant: string,
    @Res() res: Response,
    @Headers('if-none-match') ifNoneMatch?: string,
  ): Promise<void> {
    const body = await this.images.file(id, variant);
    if (!body) throw new NotFoundException('image not found');
    const etag = `"${body.sha256}"`;
    res.set({
      'Content-Type': body.mimeType,
      'Cache-Control': 'public, max-age=86400',
      ETag: etag,
      // Helmet defaults this to same-origin; the web app runs on another
      // origin and must be allowed to embed the picture.
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    // The gate above runs first, so a cached copy is only confirmed while the
    // image is still public.
    if (ifNoneMatch?.split(',').some((t) => t.trim().replace(/^W\//, '') === etag)) {
      res.status(304).end();
      return;
    }
    res.send(body.data);
  }
}
