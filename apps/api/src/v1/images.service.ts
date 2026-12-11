import { Injectable } from '@nestjs/common';
import {
  type ImageCreditItem,
  type ImageListResponse,
  type ImageSubjectType,
  type ImageVariant,
  type ImageView,
  IMAGE_VARIANTS,
} from '@kathapp/shared';
import { EntityType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { clampLimit, clampOffset } from './paging.util';
import { normalizeContentLocale, pickLocaleValue } from './locale.util';

/**
 * Images of saints and miracles (ADR 0007).
 *
 * An image is public only when it is published and not deleted, its subject
 * (saint or miracle) is published and not deleted, and both stored sizes
 * exist. Every read here goes through `PUBLIC_IMAGE`, so the list, the detail
 * page and the file download cannot disagree about that.
 */
const PUBLIC_IMAGE = Prisma.sql`
  i.status = 'published'
  AND i."deletedAt" IS NULL
  AND (
    (i."subjectType" = 'saint' AND EXISTS (
      SELECT 1 FROM "Saint" s WHERE s.id = i."subjectId"
        AND s.status = 'published' AND s."deletedAt" IS NULL))
    OR
    (i."subjectType" = 'miracle' AND EXISTS (
      SELECT 1 FROM "Miracle" m WHERE m.id = i."subjectId"
        AND m.status = 'published' AND m."deletedAt" IS NULL))
  )
  AND EXISTS (SELECT 1 FROM "ImageFile" f WHERE f."imageId" = i.id AND f.variant = 'thumb')
  AND EXISTS (SELECT 1 FROM "ImageFile" f WHERE f."imageId" = i.id AND f.variant = 'large')
`;

const SUBJECT_LABEL_FIELD: Record<ImageSubjectType, string> = {
  saint: 'name',
  miracle: 'title',
};

export function imageFilePath(id: string, variant: ImageVariant): string {
  return `/v1/images/${encodeURIComponent(id)}/${variant}`;
}

export type ImageFileBody = {
  mimeType: string;
  sha256: string;
  data: Buffer;
};

@Injectable()
export class ImagesService {
  constructor(private readonly prisma: PrismaService) {}

  /** All public images of one subject, by position. */
  async imagesOf(
    subjectType: ImageSubjectType,
    subjectId: string,
    locale: string,
  ): Promise<ImageView[]> {
    const ids = await this.publicIds(
      Prisma.sql`i."subjectType" = ${subjectType}::"EntityType" AND i."subjectId" = ${subjectId}`,
    );
    return (await this.views(ids, locale)).map(publicView);
  }

  /**
   * The title image of each subject: the public image with the lowest
   * position. One query for the whole page, never one per row.
   */
  async titleImages(
    subjectType: ImageSubjectType,
    subjectIds: string[],
    locale: string,
  ): Promise<Map<string, ImageView>> {
    const result = new Map<string, ImageView>();
    if (subjectIds.length === 0) return result;

    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT ON (i."subjectId") i.id
      FROM "Image" i
      WHERE i."subjectType" = ${subjectType}::"EntityType"
        AND i."subjectId" = ANY(${[...new Set(subjectIds)]}::text[])
        AND ${PUBLIC_IMAGE}
      ORDER BY i."subjectId", i.position, i.id
    `;
    const views = await this.views(
      rows.map((r) => r.id),
      locale,
    );
    for (const view of views) result.set(view.subjectId, publicView(view));
    return result;
  }

  /** GET /v1/images: every public image with its subject, for the credits page. */
  async listCredits(params: {
    locale?: string;
    limit?: string | number;
    offset?: string | number;
  }): Promise<ImageListResponse> {
    const locale = normalizeContentLocale(params.locale);
    const limit = clampLimit(params.limit);
    const offset = clampOffset(params.offset);

    const [countRows, idRows] = await Promise.all([
      this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*)::bigint AS count FROM "Image" i WHERE ${PUBLIC_IMAGE}
      `,
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT i.id FROM "Image" i
        WHERE ${PUBLIC_IMAGE}
        ORDER BY i."subjectType", i."subjectId", i.position, i.id
        LIMIT ${limit} OFFSET ${offset}
      `,
    ]);

    const views = await this.views(
      idRows.map((r) => r.id),
      locale,
    );
    const labels = await this.subjectLabels(views, locale);

    const items: ImageCreditItem[] = views.map(({ subjectType, subjectId, ...view }) => ({
      ...view,
      subjectType,
      subjectId,
      subjectLabel: labels.get(`${subjectType}:${subjectId}`) ?? subjectId,
    }));

    return {
      locale,
      items,
      total: Number(countRows[0]?.count ?? 0),
      limit,
      offset,
    };
  }

  /** The bytes of one size of a public image, or null (→ 404). */
  async file(id: string, variant: string): Promise<ImageFileBody | null> {
    if (!(IMAGE_VARIANTS as readonly string[]).includes(variant)) return null;
    const rows = await this.prisma.$queryRaw<ImageFileBody[]>`
      SELECT f."mimeType", f.sha256, f.data
      FROM "ImageFile" f
      JOIN "Image" i ON i.id = f."imageId"
      WHERE f."imageId" = ${id}
        AND f.variant = ${variant}::"ImageVariant"
        AND ${PUBLIC_IMAGE}
    `;
    const row = rows[0];
    if (!row) return null;
    return { ...row, data: Buffer.from(row.data) };
  }

  private async publicIds(condition: Prisma.Sql): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT i.id FROM "Image" i
      WHERE ${condition} AND ${PUBLIC_IMAGE}
      ORDER BY i.position, i.id
    `;
    return rows.map((r) => r.id);
  }

  /**
   * Views for already gated ids, in the order given. `data` is never
   * selected here: a list must not pull image bytes out of the database.
   */
  private async views(
    ids: string[],
    locale: string,
  ): Promise<Array<ImageView & { subjectType: ImageSubjectType; subjectId: string }>> {
    if (ids.length === 0) return [];
    const [rows, translations] = await Promise.all([
      this.prisma.image.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          subjectType: true,
          subjectId: true,
          position: true,
          creator: true,
          license: true,
          sourceUrl: true,
          files: { select: { variant: true, width: true, height: true } },
        },
      }),
      this.prisma.translation.findMany({
        where: {
          deletedAt: null,
          entityType: EntityType.image,
          entityId: { in: ids },
        },
        select: { entityId: true, locale: true, field: true, value: true },
      }),
    ]);

    const byImage = new Map<string, typeof translations>();
    for (const t of translations) {
      const bucket = byImage.get(t.entityId);
      if (bucket) bucket.push(t);
      else byImage.set(t.entityId, [t]);
    }

    const byId = new Map(rows.map((r) => [r.id, r]));
    const views: Array<ImageView & { subjectType: ImageSubjectType; subjectId: string }> = [];
    for (const id of ids) {
      const row = byId.get(id);
      if (!row) continue;
      const large = row.files.find((f) => f.variant === 'large');
      const thumb = row.files.find((f) => f.variant === 'thumb');
      if (!large || !thumb) continue;
      const tr = byImage.get(id) ?? [];
      views.push({
        id,
        subjectType: row.subjectType as ImageSubjectType,
        subjectId: row.subjectId,
        position: row.position,
        alt: pickLocaleValue(tr, 'alt', locale)?.value ?? null,
        caption: pickLocaleValue(tr, 'caption', locale)?.value ?? null,
        creator: row.creator,
        license: row.license,
        sourceUrl: row.sourceUrl,
        src: imageFilePath(id, 'large'),
        width: large.width,
        height: large.height,
        thumbSrc: imageFilePath(id, 'thumb'),
        thumbWidth: thumb.width,
        thumbHeight: thumb.height,
      });
    }
    return views;
  }

  private async subjectLabels(
    refs: Array<{ subjectType: ImageSubjectType; subjectId: string }>,
    locale: string,
  ): Promise<Map<string, string>> {
    const labels = new Map<string, string>();
    if (refs.length === 0) return labels;
    const rows = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        OR: refs.map((r) => ({
          entityType: r.subjectType as EntityType,
          entityId: r.subjectId,
          field: SUBJECT_LABEL_FIELD[r.subjectType],
        })),
      },
      select: { entityType: true, entityId: true, locale: true, field: true, value: true },
    });
    for (const ref of refs) {
      const key = `${ref.subjectType}:${ref.subjectId}`;
      if (labels.has(key)) continue;
      const picked = pickLocaleValue(
        rows.filter((r) => r.entityType === ref.subjectType && r.entityId === ref.subjectId),
        SUBJECT_LABEL_FIELD[ref.subjectType],
        locale,
      );
      if (picked) labels.set(key, picked.value);
    }
    return labels;
  }
}

/** Removes the internal subject fields before a view goes into a response. */
export function publicView(
  view: ImageView & { subjectType?: unknown; subjectId?: unknown },
): ImageView {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { subjectType, subjectId, ...rest } = view;
  return rest;
}

