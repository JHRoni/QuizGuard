import { createApp } from './app';
import { config } from './config';
import { prisma } from './lib/prisma';
import { startSweeper } from './services/attempts';
import { runner } from './services/runner';

async function main() {
  await prisma.$connect();
  const app = createApp();
  app.listen(config.port, async () => {
    console.log(`\n  QuizForge API  ->  http://localhost:${config.port}/api/health`);
    const langs = await runner.available();
    console.log(`  Code runner: ${runner.name} (${langs.join(', ') || 'no languages found'})\n`);
  });
  startSweeper();
}

main().catch((e) => {
  console.error('Failed to start the API. Is MySQL running and DATABASE_URL correct in server/.env?\n', e);
  process.exit(1);
});
