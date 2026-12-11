/**
 * `npm run import:curated` — writes apps/api/curated/*.json into the database
 * named by DATABASE_URL (ADR 0008).
 *
 *   --check   validate the dataset only; touches no database
 */
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { applyDataset, CuratedImportError } from './apply';
import { loadDataset, validateDataset } from './dataset';

// dist/curated/cli.js and src/curated/cli.ts are both two levels below the app.
export const CURATED_DIR = resolve(__dirname, '../../curated');

async function main(): Promise<number> {
  const data = loadDataset(CURATED_DIR);
  const problems = validateDataset(data);
  if (problems.length > 0) {
    console.error(`Dataset in ${CURATED_DIR} is invalid:\n- ${problems.join('\n- ')}`);
    return 1;
  }
  if (process.argv.includes('--check')) {
    process.stdout.write(
      `Dataset valid: ${data.sources.length} sources, ${data.saints.length} saints, ${data.miracles.length} miracles.\n`,
    );
    return 0;
  }

  const prisma = new PrismaClient();
  try {
    const report = await applyDataset(prisma, data);
    process.stdout.write(`Curated import done: ${JSON.stringify(report)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof CuratedImportError) {
      console.error(e.message);
      return 1;
    }
    throw e;
  } finally {
    await prisma.$disconnect();
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  },
);
