import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import electron from 'electron'

assert.ok(existsSync('out/main/index.js'), '没有桌面程序，请先构建')
const env = {...process.env}
delete env.ELECTRON_RUN_AS_NODE
const result = spawnSync(electron, ['--no-sandbox', 'tests/window.cjs', ...process.argv.slice(2)], {env, stdio:'inherit',timeout:30000})
if (result.error) throw result.error
assert.equal(result.status, 0, '桌面窗口测试失败')
