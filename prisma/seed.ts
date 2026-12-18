import { runSeed } from '../src/seed.js';

runSeed().catch((error) => {
  process.stderr.write(
    `Error ejecutando seed: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
