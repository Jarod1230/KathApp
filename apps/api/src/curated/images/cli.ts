/* eslint-disable no-console */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { parseCuratedImagesFile } from './images-file';
import { importImages } from './import-images';

/**
 * `npm run import:images -w @kathapp/api`
 *
 * Reads `curated/images.json` and `curated/media/` relative to the API
 * package and writes them into DATABASE_URL. Run after `import:curated`,
 * which creates the saints and miracles the images belong to.
 */
async function main(): Promise<void> {
  const root = resolve(process.cwd(), 'curated');
  const raw = JSON.parse(readFileSync(resolve(root, 'images.json'), 'utf8'));
  const { file, errors } = parseCuratedImagesFile(raw);
  if (!file) {
    for (const e of errors) console.error(e);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const result = await importImages(prisma, file.images, resolve(root, 'media'));
    if (result.errors.length) {
      console.error(`Import abgebrochen, nichts geschrieben (${result.errors.length} Fehler):`);
      for (const e of result.errors) console.error(`  ${e}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Bilder geschrieben: ${result.written}, zurückgezogen: ${result.withdrawn}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
