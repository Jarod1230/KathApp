#!/usr/bin/env node
/**
 * Fills `curated/images.json` from Wikimedia Commons and downloads the files
 * into `curated/media/` (ADR 0007).
 *
 * For every entry it asks Commons for the creator, the license and the file
 * page, refuses any license outside the list in `parseImageLicense`, and
 * stores two sizes (thumb and large) of the Commons-rendered image. The result
 * is written back into the JSON and reviewed in the pull request; the import
 * itself never touches the network.
 *
 *   npm run images:fetch -w @kathapp/api            all entries
 *   npm run images:fetch -w @kathapp/api -- lourdes only entries whose key contains "lourdes"
 *
 * Exit code 1 when any entry failed. Successful entries are still written.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  IMAGE_MIME_TYPES,
  IMAGE_VARIANT_MAX_EDGE,
  parseImageLicense,
} from '@kathapp/shared';
import { curatedMediaName } from '../dist/curated/images/images-file.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../curated');
const jsonPath = resolve(root, 'images.json');
const mediaDir = resolve(root, 'media');
const filter = process.argv[2] ?? '';

// Wikimedia's robot policy (https://w.wiki/4wJS) requires automated clients to
// name a contact, and throttles those that do not to the point of uselessness.
// Whoever runs the fetch supplies it; nothing personal is built in.
const CONTACT = (process.env.WIKIMEDIA_CONTACT ?? '').trim();
if (!CONTACT) {
  console.error(
    'WIKIMEDIA_CONTACT fehlt: eine Kontaktadresse (URL oder E-Mail) für den User-Agent,\n' +
      'wie es die Robot Policy von Wikimedia verlangt. Beispiel:\n' +
      '  WIKIMEDIA_CONTACT=https://github.com/<owner>/<repo> npm run images:fetch -w @kathapp/api',
  );
  process.exit(1);
}
const USER_AGENT = `KathApp-curated-image-fetch/0.1 (${CONTACT})`;
const API = 'https://commons.wikimedia.org/w/api.php';

/** Commons gives the creator as HTML. Keep the text. */
export function htmlToText(html) {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Wikimedia rate-limits anonymous clients hard, and cloud machines share
 * addresses. Honour Retry-After and try again rather than fail the batch.
 */
async function politeFetch(url) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.status !== 429 || attempt >= 6) return res;
    const wait = Number(res.headers.get('retry-after')) || 30;
    console.error(`  Commons bittet um Pause, warte ${wait} s …`);
    await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
  }
}

async function imageInfo(title, maxEdge) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'imageinfo',
    titles: title,
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: String(maxEdge),
    iiurlheight: String(maxEdge),
  });
  const res = await politeFetch(`${API}?${params}`);
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const body = await res.json();
  const page = body?.query?.pages?.[0];
  if (!page || page.missing) throw new Error(`${title} does not exist on Commons`);
  const info = page.imageinfo?.[0];
  if (!info) throw new Error(`${title}: no imageinfo`);
  return info;
}

async function download(url) {
  const res = await politeFetch(url);
  if (!res.ok) throw new Error(`download ${res.status} ${url}`);
  const mimeType = (res.headers.get('content-type') ?? '').split(';')[0].trim();
  return { mimeType, data: Buffer.from(await res.arrayBuffer()) };
}

/** Commons hands out the original when it is smaller than asked for. */
function renderedSize(info) {
  const isThumb = /\/thumb\//.test(info.thumburl ?? '');
  return isThumb
    ? { width: info.thumbwidth, height: info.thumbheight }
    : { width: info.width, height: info.height };
}

async function fetchEntry(img) {
  const large = await imageInfo(img.commonsFile, IMAGE_VARIANT_MAX_EDGE.large);
  const meta = large.extmetadata ?? {};

  const shortName = htmlToText(meta.LicenseShortName?.value);
  const license = parseImageLicense(shortName);
  if (!license) throw new Error(`license "${shortName}" is not on the list (ADR 0007)`);
  if (meta.NonFree?.value && String(meta.NonFree.value).toLowerCase() === 'true') {
    throw new Error('Commons marks this file as non-free');
  }

  const creator = img.creatorOverride ?? (htmlToText(meta.Artist?.value) || null);
  if (license.attributionRequired && !creator) {
    throw new Error(`${license.label} needs a creator, Commons names none (set creatorOverride)`);
  }

  const restrictions = htmlToText(meta.Restrictions?.value)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  const files = {};
  for (const [variant, info] of [
    ['large', large],
    ['thumb', await imageInfo(img.commonsFile, IMAGE_VARIANT_MAX_EDGE.thumb)],
  ]) {
    const { mimeType, data } = await download(info.thumburl);
    if (!IMAGE_MIME_TYPES.includes(mimeType)) {
      throw new Error(`${variant}: Commons delivered ${mimeType}, not an allowed type`);
    }
    const file = curatedMediaName(img, variant, mimeType);
    writeFileSync(resolve(mediaDir, file), data);
    files[variant] = {
      file,
      mimeType,
      ...renderedSize(info),
      sha256: createHash('sha256').update(data).digest('hex'),
    };
  }

  return {
    ...img,
    creator,
    license: license.code,
    sourceUrl: large.descriptionurl,
    ...(restrictions.length ? { restrictions } : { restrictions: undefined }),
    files,
  };
}

const doc = JSON.parse(readFileSync(jsonPath, 'utf8'));
mkdirSync(mediaDir, { recursive: true });
let failed = 0;

for (let i = 0; i < doc.images.length; i++) {
  const img = doc.images[i];
  const label = `${img.subject.type}/${img.subject.key}#${img.position}`;
  if (filter && !img.subject.key.includes(filter)) continue;
  try {
    doc.images[i] = await fetchEntry(img);
    const warn = doc.images[i].restrictions?.length
      ? `  WARNUNG Einschränkungen: ${doc.images[i].restrictions.join(', ')}`
      : '';
    console.log(`ok   ${label}  ${doc.images[i].license}  ${doc.images[i].creator ?? '(ohne Urheber)'}${warn}`);
  } catch (err) {
    failed += 1;
    console.error(`FEHL ${label}  ${img.commonsFile}: ${err.message}`);
  }
  // Be gentle with a volunteer-run API.
  await new Promise((r) => setTimeout(r, 1500));
}

writeFileSync(jsonPath, `${JSON.stringify(doc, null, 2)}\n`);
if (failed) {
  console.error(`${failed} Eintrag/Einträge fehlgeschlagen.`);
  process.exit(1);
}
