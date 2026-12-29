const {app, BrowserWindow} = require('electron')
// 本机 Windows 11 的渲染器沙箱会以 STATUS_BREAKPOINT 崩溃（见 README 已知限制），
// 测试环境统一关闭沙箱，仅用于验证窗口与页面加载，不代表打包后的默认配置。
app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-gpu-compositing')
const {join,resolve} = require('node:path')
const {mkdirSync,rmSync} = require('node:fs')
const assert = require('node:assert/strict')
// 受限环境无法写入系统临时目录，测试 profile 固定放在工程内 .cache 下。
const profile = resolve('.cache/smoke-profile')
rmSync(profile, {recursive:true, force:true})
mkdirSync(profile, {recursive:true})
app.setPath('userData', profile)
const fail = err => { console.error('SMOKE_FAIL', err); app.exit(1) }
process.on('uncaughtException', e => fail(['uncaught', e && e.stack || String(e)]))
app.on('child-process-gone', (_e, d) => console.log('SMOKE child-gone:', JSON.stringify(d)))
setTimeout(()=>fail('窗口加载超时'), 18000)
function check(win) {
  console.log('SMOKE: window created')
  win.show = () => {}
  const wc = win.webContents
  wc.on('preload-error', (_,path,error)=>fail(error))
  wc.on('did-fail-load', (_e,code,msg)=>fail([code,msg]))
  wc.on('render-process-gone', (_e, d) => fail(['render-gone', d]))
  wc.on('console-message', (e) => console.log('SMOKE console:', e.level, e.message))
  wc.once('did-finish-load', async () => {
    console.log('SMOKE: did-finish-load')
    try {
      const js = code => wc.executeJavaScript(code)
      await js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
      assert.match(await js('document.title'), /MC Dev Studio/)
      assert.match(await js('document.body.innerText'), /配方/)
      assert.match(await js('document.body.innerText'), /minecraft:crafting_shapeless/)
      assert.match(await js('document.body.innerText'), /数据包格式 94\.1/)
      assert.equal(await js('typeof window.require'), 'undefined')
      assert.equal(await js('typeof window.studio'), 'object')
      console.log('PASS: Electron 中文窗口、隔离 preload、渲染进程')
      app.exit(0)
    } catch(e) { fail(e) }
  })
}
app.on('ready', () => {
  console.log('SMOKE: app ready')
  // 直接复用生产主进程模块里的窗口创建逻辑，避免测试与主进程 ready 时序竞争。
  const {createMainWindow} = require(resolve('out/main/index.js'))
  const win = createMainWindow({show:false})
  check(win)
})
