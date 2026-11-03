import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, registry, sampleDeck, checkDeck } from '../phase1/phase1-lib.mjs'

assert.equal(registry.length, 17)
assert.deepEqual(registry.slice(10).map(x => x.id), ['agenda', 'summary', 'end', 'quote', 'metrics', 'process', 'code'])
const source = readFileSync(join(root, 'examples/all-layouts/slides.md'), 'utf8')
assert.equal(source, sampleDeck(registry))
for (const preset of ['classic', 'minimal', 'tech', 'bold']) {
  assert.deepEqual(await checkDeck(source.replace('variant: classic', `variant: ${preset}`)), [])
}
console.log('Theme expansion: 17 layouts × 4 themes; generated sample and contracts passed.')
