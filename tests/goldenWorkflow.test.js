import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { parseCsv, ratingBand, shuffle, mulberry32 } from '../evals/lib.mjs'

test('rating bands keep unrated data separate', () => {
  assert.equal(ratingBand(1), '1-2')
  assert.equal(ratingBand(3), '3')
  assert.equal(ratingBand(5), '4-5')
  assert.equal(ratingBand(null), 'unrated')
})

test('seeded shuffle is reproducible', () => {
  const first = shuffle(['a', 'b', 'c', 'd'], mulberry32(42))
  const second = shuffle(['a', 'b', 'c', 'd'], mulberry32(42))
  assert.deepEqual(first, second)
})

test('golden blind sample excludes engine labels', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'golden-'))
  const input = path.join(directory, 'classified.json')
  const items = Array.from({ length: 30 }, (_, index) => ({
    id: `item-${index}`,
    source: index % 2 ? 'play' : 'apple',
    rating: index % 5 + 1,
    text: `This is a sufficiently long evidence statement number ${index}.`,
    theme: 'other',
    rebook_signal: 'unclear',
  }))
  await fs.writeFile(input, JSON.stringify(items))

  execFileSync(process.execPath, [
    'scripts/sample_golden.mjs',
    '--in',
    input,
    '--n',
    '20',
    '--seed',
    '42',
    '--outdir',
    directory,
  ], { encoding: 'utf8' })

  const blindText = await fs.readFile(path.join(directory, 'golden_blind.csv'), 'utf8')
  const blind = parseCsv(blindText)
  const key = JSON.parse(await fs.readFile(path.join(directory, 'golden_engine_key.json'), 'utf8'))
  assert.equal(blind.length, 20)
  assert.equal(blind.every((row) => row.engine_theme === undefined), true)
  assert.equal(Object.keys(key).length, 20)
  assert.equal(await fs.readFile(path.join(directory, 'golden_engine_key.json'), 'utf8').then((text) => text.includes('engine_theme')), true)
})

test('golden evaluator refuses TODO human labels', async () => {
  const directory = '/tmp/urban-golden-placeholder-check'
  await fs.mkdir(directory, { recursive: true })
  await fs.writeFile(path.join(directory, 'golden_blind.csv'), [
    'id,source,rating,text,human_theme,human_rebook_signal,human_failure_tag,notes',
    'x-1,apple,1,This is sufficiently long evidence text,TODO_HUMAN,TODO_HUMAN,,',
  ].join('\n'))
  await fs.writeFile(path.join(directory, 'golden_engine_key.json'), JSON.stringify({
    'x-1': { engine_theme: 'other', engine_rebook_signal: 'unclear' },
  }))
  const result = spawnSync(process.execPath, [
    'evals/run_golden.mjs',
    '--golden',
    path.join(directory, 'golden_blind.csv'),
    '--key',
    path.join(directory, 'golden_engine_key.json'),
    '--out',
    directory,
  ], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Cannot score/)
})
