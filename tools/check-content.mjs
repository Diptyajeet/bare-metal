// Fails the build when a published part has no 3D object, no description, or a fact without a source.
import fs from 'node:fs';
import { seed, validateRelease } from '../packages/content/src/index.ts';

const manifest = JSON.parse(fs.readFileSync(new URL('../packages/content/src/generated/manifest.json', import.meta.url)));
const problems = validateRelease(seed, manifest);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Content is ready: ${seed.systems.length} systems, ${seed.parts.length} parts, ${seed.facts.length} facts, ${seed.tours.length} tours.`);
