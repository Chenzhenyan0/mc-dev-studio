import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
const file = 'src/core/catalog.json'
assert.ok(existsSync(file), '缺少离线版本表')
const { releases, items } = JSON.parse(readFileSync(file, 'utf8'))
assert.deepEqual(releases.map(r => r.format), ['48','48','57','57','61','71','80','81','81','88.0','88.0','94.1'])
assert.equal(items.diamond[0], '钻石')
assert.equal(items.diamond_sword[1][0], 1)
assert.equal(items.oak_log[1][11], 64)
assert.equal(items.copper_sword[1][0], 0)
assert.equal(items.copper_sword[1][11], 1)
for (const [i, release] of releases.entries()) {
  const valid = Object.values(items).filter(row => row[1][i] > 0)
  assert.ok(valid.length > 1300)
  console.log(release.id, release.format, valid.length)
}
