import {
  IMAGE_MIME_TYPES,
  IMAGE_SUBJECT_TYPES,
  IMAGE_VARIANTS,
  type ImageSubjectType,
  type ImageVariant,
} from '@kathapp/shared';
import { CURATED_ID_PREFIX, CURATED_KEY_PATTERN, curatedId } from '../ids';

/**
 * The shape of `apps/api/curated/images.json` (ADR 0007).
 *
 * Hand-written per image: `subject`, `position`, `status`, `commonsFile` and
 * `translations`. Written by `npm run images:fetch` from Wikimedia Commons and
 * reviewed in the pull request: `creator`, `license`, `sourceUrl`, `files`.
 */
export interface CuratedImageFile {
  /** File name inside `curated/media/`. */
  file: string;
  mimeType: string;
  width: number;
  height: number;
  sha256: string;
}

export interface CuratedImage {
  subject: { type: ImageSubjectType; key: string };
  position: number;
  status: 'draft' | 'published';
  commonsFile: string;
  /** Content locale → { alt, caption }. German alt text is required. */
  translations: Record<string, { alt?: string; caption?: string }>;
  /** Overrides the creator Commons reports, when that is unusable. */
  creatorOverride?: string;
  creator?: string | null;
  license?: string;
  sourceUrl?: string;
  /** Warnings Commons attached, e.g. personality rights. For the reviewer. */
  restrictions?: string[];
  files?: Partial<Record<ImageVariant, CuratedImageFile>>;
}

export interface CuratedImagesFile {
  images: CuratedImage[];
}


/** Structural check of the JSON before anything touches the database. */
export function parseCuratedImagesFile(raw: unknown): {
  file: CuratedImagesFile | null;
  errors: string[];
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as CuratedImagesFile).images)) {
    return { file: null, errors: ['images.json: top-level "images" array missing'] };
  }
  const images = (raw as CuratedImagesFile).images;
  const seen = new Set<string>();
  images.forEach((img, i) => {
    const at = `images[${i}]`;
    if (!img || typeof img !== 'object') {
      errors.push(`${at}: not an object`);
      return;
    }
    if (!img.subject || !(IMAGE_SUBJECT_TYPES as readonly string[]).includes(img.subject.type)) {
      errors.push(`${at}: subject.type must be saint or miracle`);
    }
    if (!img.subject || typeof img.subject.key !== 'string' || !CURATED_KEY_PATTERN.test(img.subject.key)) {
      errors.push(`${at}: subject.key must be a lower-case slug`);
    }
    if (!Number.isInteger(img.position) || img.position < 0) {
      errors.push(`${at}: position must be an integer >= 0`);
    }
    if (img.status !== 'draft' && img.status !== 'published') {
      errors.push(`${at}: status must be draft or published`);
    }
    if (typeof img.commonsFile !== 'string' || !img.commonsFile.startsWith('File:')) {
      errors.push(`${at}: commonsFile must start with "File:"`);
    }
    const key = `${img.subject?.type}:${img.subject?.key}:${img.position}`;
    if (seen.has(key)) errors.push(`${at}: duplicate subject and position ${key}`);
    seen.add(key);
    for (const variant of IMAGE_VARIANTS) {
      const f = img.files?.[variant];
      if (!f) continue;
      if (!(IMAGE_MIME_TYPES as readonly string[]).includes(f.mimeType)) {
        errors.push(`${at}: files.${variant}.mimeType ${f.mimeType} not allowed`);
      }
      if (typeof f.file !== 'string' || f.file.includes('/') || f.file.includes('..')) {
        errors.push(`${at}: files.${variant}.file must be a plain file name`);
      }
    }
  });
  return { file: errors.length ? null : { images }, errors };
}

/** The id the curated import (ADR 0008) gave the saint or miracle. */
export function curatedSubjectId(type: ImageSubjectType, key: string): string {
  return curatedId(type, key);
}

/** Stable, so a re-import updates instead of duplicating. */
export function curatedImageId(img: Pick<CuratedImage, 'subject' | 'position'>): string {
  return `${CURATED_ID_PREFIX}image_${img.subject.type}_${img.subject.key}_${img.position}`;
}

/** File name in curated/media for one stored size. */
export function curatedMediaName(
  img: Pick<CuratedImage, 'subject' | 'position'>,
  variant: ImageVariant,
  mimeType: string,
): string {
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${img.subject.type}-${img.subject.key}-${img.position}-${variant}.${ext}`;
}
