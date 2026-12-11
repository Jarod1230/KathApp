import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { curatedId } from '../../src/curated/ids';
import type { CuratedImage } from '../../src/curated/images/images-file';
import { importImages, sniffMimeType } from '../../src/curated/images/import-images';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  prisma,
  resetDomainTables,
} from './db';

/**
 * The curated image import (ADR 0007). Each rejection test breaks exactly one
 * rule and checks that nothing at all was written: one bad entry stops the
 * whole batch. Synthetic on purpose (CLAUDE.md): no real file or person.
 */
const JPEG = (tag: string) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(tag)]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

describe('sniffMimeType', () => {
  it('recognises the three allowed types and nothing else', () => {
    expect(sniffMimeType(JPEG('x'))).toBe('image/jpeg');
    expect(sniffMimeType(PNG)).toBe('image/png');
    expect(sniffMimeType(Buffer.from('RIFF0000WEBPVP8 '))).toBe('image/webp');
    expect(sniffMimeType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
  });
});

describe.skipIf(!hasTestDatabase)('importImages (integration)', () => {
  let db: PrismaClient;
  let media: string;
  const saintId = curatedId('saint', 'stub-saint');

  function entry(overrides: Partial<CuratedImage> = {}): CuratedImage {
    const large = JPEG('large');
    const thumb = JPEG('thumb');
    writeFileSync(join(media, 'large.jpg'), large);
    writeFileSync(join(media, 'thumb.jpg'), thumb);
    return {
      subject: { type: 'saint', key: 'stub-saint' },
      position: 0,
      status: 'published',
      commonsFile: 'File:Stub (dev).jpg',
      translations: {
        de: { alt: 'Stub Alt (dev)', caption: 'Stub Unterschrift (dev)' },
        en: { alt: 'Stub alt (dev)' },
      },
      creator: 'Stub Creator (dev)',
      license: 'CC-BY-SA-4.0',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Stub_(dev).jpg',
      files: {
        large: { file: 'large.jpg', mimeType: 'image/jpeg', width: 1280, height: 960, sha256: sha(large) },
        thumb: { file: 'thumb.jpg', mimeType: 'image/jpeg', width: 480, height: 360, sha256: sha(thumb) },
      },
      ...overrides,
    };
  }

  async function nothingWritten(): Promise<void> {
    expect(await db.image.count()).toBe(0);
    expect(await db.imageFile.count()).toBe(0);
    expect(await db.translation.count({ where: { entityType: 'image' } })).toBe(0);
  }

  beforeAll(() => {
    migrateTestSchema();
    db = prisma();
  }, 60_000);

  beforeEach(async () => {
    await resetDomainTables();
    media = mkdtempSync(join(tmpdir(), 'kathapp-media-'));
    await db.saint.create({ data: { id: saintId, status: 'published' } });
  });

  afterAll(async () => {
    await disconnect();
  });

  it('writes the image, both sizes and its translations, and is repeatable', async () => {
    const first = await importImages(db, [entry()], media);
    const second = await importImages(db, [entry()], media);

    expect(first.errors).toEqual([]);
    expect(second.errors).toEqual([]);
    const images = await db.image.findMany({ include: { files: true } });
    expect(images).toHaveLength(1);
    expect(images[0]).toMatchObject({
      id: 'cur_image_saint_stub-saint_0',
      subjectType: 'saint',
      subjectId: saintId,
      license: 'CC-BY-SA-4.0',
      status: 'published',
      deletedAt: null,
    });
    expect(images[0].files.map((f) => f.variant).sort()).toEqual(['large', 'thumb']);
    const tr = await db.translation.findMany({
      where: { entityType: 'image' },
      orderBy: [{ locale: 'asc' }, { field: 'asc' }],
    });
    expect(tr.map((t) => `${t.locale}.${t.field}`)).toEqual(['de.alt', 'de.caption', 'en.alt']);
  });

  it('rejects a subject that does not exist', async () => {
    const result = await importImages(
      db,
      [entry({ subject: { type: 'miracle', key: 'stub-saint' } })],
      media,
    );
    expect(result.errors.join()).toContain('does not exist');
    await nothingWritten();
  });

  it('rejects a deleted subject', async () => {
    await db.saint.update({ where: { id: saintId }, data: { deletedAt: new Date() } });
    const result = await importImages(db, [entry()], media);
    expect(result.errors.join()).toContain('does not exist or is deleted');
    await nothingWritten();
  });

  it('rejects a BY license without creator', async () => {
    const result = await importImages(db, [entry({ creator: null })], media);
    expect(result.errors.join()).toContain('creator_required');
    await nothingWritten();
  });

  it('rejects a non-free license', async () => {
    const result = await importImages(db, [entry({ license: 'CC-BY-NC-4.0' })], media);
    expect(result.errors.join()).toContain('license_not_allowed');
    await nothingWritten();
  });

  it('rejects a file whose bytes changed after review', async () => {
    const e = entry();
    writeFileSync(join(media, 'large.jpg'), JPEG('tampered'));
    const result = await importImages(db, [e], media);
    expect(result.errors.join()).toContain('does not match its sha256');
    await nothingWritten();
  });

  it('rejects a file that is not the recorded type', async () => {
    const e = entry();
    writeFileSync(join(media, 'thumb.jpg'), PNG);
    e.files!.thumb!.sha256 = sha(PNG);
    const result = await importImages(db, [e], media);
    expect(result.errors.join()).toContain('is image/png, recorded image/jpeg');
    await nothingWritten();
  });

  it('stops the whole batch when one entry is bad', async () => {
    const good = entry();
    const bad = entry({ position: 1, license: 'Fair use' });
    const result = await importImages(db, [good, bad], media);
    expect(result.errors).toHaveLength(1);
    await nothingWritten();
  });

  it('withdraws an image that left the file', async () => {
    await importImages(db, [entry(), entry({ position: 1 })], media);
    const result = await importImages(db, [entry()], media);

    expect(result.withdrawn).toBe(1);
    const gone = await db.image.findUnique({ where: { id: 'cur_image_saint_stub-saint_1' } });
    expect(gone?.deletedAt).not.toBeNull();
  });
});
