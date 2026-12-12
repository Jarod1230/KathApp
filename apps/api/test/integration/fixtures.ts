import {
  EdgeType,
  EntityType,
  LocationPrecision,
  PublishStatus,
  RecognitionAuthority,
  RecognitionStanding,
  RecognitionTrack,
} from '@prisma/client';
import { prisma } from './db';

/**
 * Fixtures are deliberately synthetic. CLAUDE.md forbids anything that could
 * be mistaken for curated domain knowledge, so nothing here names a real
 * saint, miracle or source.
 */
export type TranslationInput = {
  locale: string;
  field: string;
  value: string;
};

type EntityOptions = {
  status?: PublishStatus;
  deleted?: boolean;
  translations?: TranslationInput[];
};

async function addTranslations(
  entityType: EntityType,
  entityId: string,
  translations: TranslationInput[],
): Promise<void> {
  if (!translations.length) return;
  await prisma().translation.createMany({
    data: translations.map((t) => ({ entityType, entityId, ...t })),
  });
}

export async function seedSaint(opts: EntityOptions = {}): Promise<string> {
  const saint = await prisma().saint.create({
    data: {
      status: opts.status ?? PublishStatus.published,
      deletedAt: opts.deleted ? new Date() : null,
    },
  });
  await addTranslations(EntityType.saint, saint.id, opts.translations ?? []);
  return saint.id;
}

export async function seedMiracle(
  opts: EntityOptions & {
    latitude?: number;
    longitude?: number;
    locationPrecision?: LocationPrecision;
    countryCode?: string;
  } = {},
): Promise<string> {
  const hasCoordinates = opts.latitude !== undefined;
  const miracle = await prisma().miracle.create({
    data: {
      status: opts.status ?? PublishStatus.published,
      deletedAt: opts.deleted ? new Date() : null,
      latitude: opts.latitude ?? null,
      longitude: opts.longitude ?? null,
      locationPrecision:
        opts.locationPrecision ?? (hasCoordinates ? LocationPrecision.exact : null),
      countryCode: opts.countryCode ?? null,
    },
  });
  await addTranslations(EntityType.miracle, miracle.id, opts.translations ?? []);
  return miracle.id;
}

export async function seedSource(
  opts: EntityOptions & { language?: string; shelfmark?: string } = {},
): Promise<string> {
  const source = await prisma().source.create({
    data: {
      status: opts.status ?? PublishStatus.published,
      deletedAt: opts.deleted ? new Date() : null,
      language: opts.language ?? 'la',
      shelfmark: opts.shelfmark ?? null,
    },
  });
  await addTranslations(EntityType.source, source.id, opts.translations ?? []);
  return source.id;
}

export async function seedCitation(opts: {
  sourceId: string;
  entityType: EntityType;
  entityId: string;
  locus?: string;
}): Promise<string> {
  const citation = await prisma().citation.create({
    data: {
      sourceId: opts.sourceId,
      entityType: opts.entityType,
      entityId: opts.entityId,
      locus: opts.locus ?? 'fol. 1r',
    },
  });
  return citation.id;
}

export async function seedEdge(opts: {
  type: EdgeType;
  fromId: string;
  toId: string;
}): Promise<string> {
  const edge = await prisma().edge.create({ data: opts });
  return edge.id;
}

/**
 * A recognition with its own citation. The defaults make it fully public
 * (recognition and source published); each test turns off exactly one hop.
 */
export async function seedRecognition(opts: {
  miracleId: string;
  standing: RecognitionStanding;
  track?: RecognitionTrack;
  authorityLevel?: RecognitionAuthority | null;
  status?: PublishStatus;
  deleted?: boolean;
  sourceStatus?: PublishStatus;
  sourceDeleted?: boolean;
  citationDeleted?: boolean;
  determination?: string;
  createdAt?: Date;
  authority?: TranslationInput[];
  /** Cite this existing source instead of seeding a fresh one. */
  sourceId?: string;
  locus?: string;
}): Promise<string> {
  const sourceId =
    opts.sourceId ??
    (await seedSource({
      status: opts.sourceStatus ?? PublishStatus.published,
      deleted: opts.sourceDeleted,
    }));
  const citation = await prisma().citation.create({
    data: {
      sourceId,
      locus: opts.locus ?? 'p. 1 (stub)',
      entityType: EntityType.recognition,
      deletedAt: opts.citationDeleted ? new Date() : null,
    },
  });
  const recognition = await prisma().recognition.create({
    data: {
      miracleId: opts.miracleId,
      status: opts.status ?? PublishStatus.published,
      deletedAt: opts.deleted ? new Date() : null,
      track: opts.track ?? RecognitionTrack.other,
      standing: opts.standing,
      authorityLevel: opts.authorityLevel ?? null,
      determination: opts.determination ?? null,
      citationId: citation.id,
      ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
    },
  });
  await addTranslations(EntityType.recognition, recognition.id, opts.authority ?? []);
  return recognition.id;
}

/**
 * An image with both stored sizes (ADR 0007). The defaults make it public;
 * each test turns off exactly one condition. The bytes are a stub, not a
 * picture: nothing here decodes them.
 */
export async function seedImage(opts: {
  subjectType: 'saint' | 'miracle';
  subjectId: string;
  position?: number;
  status?: PublishStatus;
  deleted?: boolean;
  variants?: Array<'thumb' | 'large'>;
  license?: string;
  creator?: string | null;
  translations?: TranslationInput[];
}): Promise<string> {
  const image = await prisma().image.create({
    data: {
      subjectType: opts.subjectType,
      subjectId: opts.subjectId,
      position: opts.position ?? 0,
      status: opts.status ?? PublishStatus.published,
      deletedAt: opts.deleted ? new Date() : null,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Stub_(dev).jpg',
      creator: opts.creator === undefined ? 'Stub Creator (dev)' : opts.creator,
      license: opts.license ?? 'CC-BY-SA-4.0',
    },
  });
  for (const variant of opts.variants ?? ['thumb', 'large']) {
    const data = Buffer.from(`stub-${variant}-${image.id}`);
    await prisma().imageFile.create({
      data: {
        imageId: image.id,
        variant,
        mimeType: 'image/jpeg',
        width: variant === 'thumb' ? 480 : 1280,
        height: variant === 'thumb' ? 320 : 853,
        byteSize: data.length,
        sha256: `sha-${variant}-${image.id}`,
        data,
      },
    });
  }
  await addTranslations(EntityType.image, image.id, opts.translations ?? []);
  return image.id;
}
