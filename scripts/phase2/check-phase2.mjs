import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { root, sampleDeck, checkDeck } from '../phase1/phase1-lib.mjs'

export function minimalDeck() {
  return sampleDeck().replace('variant: classic', 'variant: minimal')
}
const path = join(root, 'examples/theme-comparison/slides.md')
if (process.argv.includes('--write')) {
  mkdirSync(join(root, 'examples/phase2'), { recursive: true })
  writeFileSync(path, minimalDeck())
}
assert.equal(readFileSync(path, 'utf8'), minimalDeck(), 'Regenerate with node scripts/phase2/check-phase2.mjs --write')
assert.deepEqual(await checkDeck(readFileSync(path, 'utf8'), path), [])
console.log('Theme comparison: Minimal uses the shared ten-layout fixture; deck contract passed.')
