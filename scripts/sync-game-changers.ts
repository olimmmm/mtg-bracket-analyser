import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fetchScryfallQueryNames } from '../src/core/scryfall.ts';

async function main() {
  console.log('Syncing Scryfall live tags (is:gamechanger, otag:extra-turn, otag:mass-land-denial)...');
  const [gameChangers, extraTurns, mld] = await Promise.all([
    fetchScryfallQueryNames('is:gamechanger'),
    fetchScryfallQueryNames('otag:extra-turn legal:commander'),
    fetchScryfallQueryNames('otag:mass-land-denial legal:commander'),
  ]);

  const cacheDir = resolve('.cache');
  mkdirSync(cacheDir, { recursive: true });
  const cachePath = join(cacheDir, 'scryfall-tags.json');
  writeFileSync(
    cachePath,
    JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        gameChangers: [...new Set(gameChangers)].sort(),
        extraTurns: [...new Set(extraTurns)].sort(),
        mld: [...new Set(mld)].sort(),
      },
      null,
      2
    )
  );

  // Compare against local Dec 14, 2026 config
  const localConfig = JSON.parse(
    readFileSync(resolve('src/config/game-changers.json'), 'utf8')
  ) as { cards: Array<{ name: string }> };
  const localSet = new Set(localConfig.cards.map((c) => c.name.toLowerCase()));
  const liveSet = new Set(gameChangers.map((n) => n.split(' // ')[0].toLowerCase()));

  const addedOnScryfall = [...liveSet].filter((n) => !localSet.has(n));
  const missingOnScryfall = [...localSet].filter((n) => !liveSet.has(n));

  console.log(`Saved cache to ${cachePath}`);
  console.log(`- Extra-turn tagged names: ${extraTurns.length}`);
  console.log(`- Mass Land Denial tagged names: ${mld.length}`);
  console.log(`- Game Changers diff vs src/config/game-changers.json:`);
  console.log(`  Added on Scryfall: ${addedOnScryfall.length ? addedOnScryfall.join(', ') : 'none'}`);
  console.log(`  Missing on Scryfall: ${missingOnScryfall.length ? missingOnScryfall.join(', ') : 'none'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
