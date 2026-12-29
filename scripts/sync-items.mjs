// Maintainer-only operation. No network is needed to use, test or build the editor.
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

async function json(url, sha) {
  for (let attempt=1; ; attempt++) {
    try {
      const r = await fetch(url, {signal: AbortSignal.timeout(22000)})
      if (!r.ok) throw Error(`${url} ${r.status}`)
      const bytes = Buffer.from(await r.arrayBuffer())
      if (sha) assert.equal(createHash('sha1').update(bytes).digest('hex'), sha)
      return JSON.parse(bytes.toString())
    } catch (e) {
      if (attempt === 5) throw e
      await delay(350 * attempt)
    }
  }
}

const manifest = await json('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json')
const targets = manifest.versions.filter(v => /^1\.21(?:\.\d+)?$/.test(v.id) && v.type === 'release').reverse()
assert.equal(targets.length, 12)
const latest = targets.at(-1)
const {assetIndex} = await json(latest.url, latest.sha1)
const assets = await json(assetIndex.url, assetIndex.sha1)
const {hash} = assets.objects['minecraft/lang/zh_cn.json']
const lang = await json(`https://resources.download.minecraft.net/${hash.slice(0,2)}/${hash}`, hash)
const releases = [], items = Object.create(null)
for (const [i,{id}] of targets.entries()) {
  const root = `https://raw.githubusercontent.com/misode/mcmeta/${id}-summary/`
  const [v, table] = await Promise.all([json(root+'version.json'), json(root+'item_components/data.json')])
  assert.equal(v.id, id)
  assert.ok(Object.keys(table).length > 1300)
  const format = [v.data_pack_version, v.data_pack_version_minor].filter(n=>n!==undefined).join('.')
  releases.push({id, format})
  for (const [name, props] of Object.entries(table)) {
    if (name === 'air') continue
    assert.match(name, /^[a-z0-9_]+$/)
    const count = props['minecraft:max_stack_size']
    assert.ok(Number.isInteger(count) && count>0 && count<=99, name)
    const label = lang[props['minecraft:item_name']?.translate] || lang[`item.minecraft.${name}`] || lang[`block.minecraft.${name}`] || name
    items[name] ??= [label, Array(targets.length).fill(0)]
    items[name][1][i] = count
  }
  console.log(id, format, Object.keys(table).length)
}
await mkdir('src/core', {recursive:true})
await writeFile('src/core/catalog.json', JSON.stringify({releases, items})+'\n')
