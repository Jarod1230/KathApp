import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { IMAGE_VARIANTS, validateImageRecord } from '@kathapp/shared';
import { EntityType, ImageVariant, PrismaClient, PublishStatus } from '@prisma/client';
import {
  curatedImageId,
  curatedSubjectId,
  type CuratedImage,
} from './images-file';

/**
 * Writes curated images into the database (ADR 0007). No network: the files
 * were fetched and reviewed beforehand and live in `curated/media/`.
 *
 * What the read path would skip silently, this rejects: an unknown or deleted
 * subject, a license outside the list, a BY license without creator, a
 * missing German alt text, a missing file, a file whose bytes do not match
 * the recorded hash or type. One bad entry stops the whole import before
 * anything is written, so the database never holds half a batch.
 */
export type ImportImagesResult = {
  written: number;
  withdrawn: number;
  errors: string[];
};

/** The type the bytes actually are, from their first bytes. */
export function sniffMimeType(data: Buffer): string | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    data.length >= 8 &&
    data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    data.length >= 12 &&
    data.subarray(0, 4).toString('latin1') === 'RIFF' &&
    data.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

type Prepared = {
  img: CuratedImage;
  id: string;
  subjectId: string;
  files: Array<{
    variant: ImageVariant;
    mimeType: string;
    width: number;
    height: number;
    sha256: string;
    data: Buffer;
  }>;
};

export async function importImages(
  prisma: PrismaClient,
  images: CuratedImage[],
  mediaDir: string,
): Promise<ImportImagesResult> {
  const errors: string[] = [];
  const prepared: Prepared[] = [];

  for (const img of images) {
    const id = curatedImageId(img);
    const at = `${img.subject.type}/${img.subject.key}#${img.position}`;
    const alt: Record<string, string | undefined> = {};
    for (const [locale, t] of Object.entries(img.translations ?? {})) alt[locale] = t.alt;

    const recordErrors = validateImageRecord({
      subjectType: img.subject.type,
      position: img.position,
      license: img.license ?? '',
      creator: img.creator ?? null,
      sourceUrl: img.sourceUrl ?? '',
      alt,
    });
    for (const e of recordErrors) errors.push(`${at}: ${e}`);

    const subjectId = curatedSubjectId(img.subject.type, img.subject.key);
    const subject =
      img.subject.type === 'saint'
        ? await prisma.saint.findFirst({ where: { id: subjectId, deletedAt: null } })
        : await prisma.miracle.findFirst({ where: { id: subjectId, deletedAt: null } });
    if (!subject) errors.push(`${at}: subject ${subjectId} does not exist or is deleted`);

    const files: Prepared['files'] = [];
    for (const variant of IMAGE_VARIANTS) {
      const meta = img.files?.[variant];
      if (!meta) {
        errors.push(`${at}: files.${variant} missing (run images:fetch)`);
        continue;
      }
      let data: Buffer;
      try {
        data = await readFile(join(mediaDir, meta.file));
      } catch {
        errors.push(`${at}: ${meta.file} not found in ${mediaDir}`);
        continue;
      }
      const sha256 = createHash('sha256').update(data).digest('hex');
      if (sha256 !== meta.sha256) errors.push(`${at}: ${meta.file} does not match its sha256`);
      const sniffed = sniffMimeType(data);
      if (sniffed !== meta.mimeType) {
        errors.push(`${at}: ${meta.file} is ${sniffed ?? 'not an allowed image'}, recorded ${meta.mimeType}`);
      }
      files.push({
        variant: variant as ImageVariant,
        mimeType: meta.mimeType,
        width: meta.width,
        height: meta.height,
        sha256,
        data,
      });
    }
    prepared.push({ img, id, subjectId, files });
  }

  if (errors.length) return { written: 0, withdrawn: 0, errors };

  const keep = prepared.map((p) => p.id);
  let withdrawn = 0;
  await prisma.$transaction(
    async (tx) => {
      for (const p of prepared) {
        const fields = {
          status: p.img.status as PublishStatus,
          subjectType: p.img.subject.type as EntityType,
          subjectId: p.subjectId,
          position: p.img.position,
          sourceUrl: p.img.sourceUrl!,
          commonsFile: p.img.commonsFile,
          creator: p.img.creator ?? null,
          license: p.img.license!,
          deletedAt: null,
        };
        await tx.image.upsert({
          where: { id: p.id },
          create: { id: p.id, ...fields },
          update: fields,
        });
        for (const f of p.files) {
          const { variant, ...rest } = f;
          const data = { ...rest, byteSize: f.data.length };
          await tx.imageFile.upsert({
            where: { imageId_variant: { imageId: p.id, variant } },
            create: { imageId: p.id, variant, ...data },
            update: data,
          });
        }
        // Translations: exactly what the file says, nothing left over.
        await tx.translation.deleteMany({
          where: { entityType: EntityType.image, entityId: p.id },
        });
        const rows = Object.entries(p.img.translations ?? {}).flatMap(([locale, t]) =>
          (['alt', 'caption'] as const)
            .filter((field) => (t[field] ?? '').trim())
            .map((field) => ({
              entityType: EntityType.image,
              entityId: p.id,
              locale,
              field,
              value: t[field]!.trim(),
            })),
        );
        if (rows.length) await tx.translation.createMany({ data: rows });
      }

      // An image removed from the file is withdrawn, not left public.
      const gone = await tx.image.updateMany({
        where: { id: { startsWith: 'cur_image_', notIn: keep }, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      withdrawn = gone.count;
    },
    { timeout: 120_000 },
  );

  return { written: prepared.length, withdrawn, errors: [] };
}
