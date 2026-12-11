import { Module } from '@nestjs/common';
import { V1Controller } from './v1.controller';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { EntitiesService } from './entities.service';
import { DirectoryService } from './directory.service';
import { SaintsController } from './saints.controller';
import { MiraclesController } from './miracles.controller';
import { SourcesController } from './sources.controller';
import { ImagesController } from './images.controller';
import { ImagesService } from './images.service';

@Module({
  controllers: [
    V1Controller,
    SearchController,
    SaintsController,
    MiraclesController,
    SourcesController,
    ImagesController,
  ],
  providers: [SearchService, EntitiesService, DirectoryService, ImagesService],
})
export class V1Module {}
