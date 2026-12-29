import { ipcMain, dialog, BrowserWindow } from 'electron'
import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { buildPack, assertSafeTarget } from './pack'
import { readFolder, readZip, readPackMeta, detectVersion } from './archive'
import type { Draft } from '../core/recipe'

export type ExportRequest = { version:string, description:string, recipes:Draft[], suggestedName:string }

async function writeFiles(root:string, files:Map<string,Buffer>) {
  for (const [rel, buf] of files) {
    const full = join(root, rel)
    await mkdir(dirname(full), { recursive:true })
    await writeFile(full, buf)
  }
}

export function registerIpc() {
  ipcMain.handle('export:folder', async (event, req:ExportRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)!
    const picked = await dialog.showOpenDialog(win, {
      title:'选择数据包的父目录', properties:['openDirectory','createDirectory']
    })
    if (picked.canceled || !picked.filePaths[0]) return { ok:false, canceled:true }
    const target = join(picked.filePaths[0], req.suggestedName)
    try {
      assertSafeTarget(target, existsSync)
      const files = buildPack(req)
      await writeFiles(target, files)
      return { ok:true, path: target, count: files.size }
    } catch (e) {
      return { ok:false, error: (e as Error).message }
    }
  })

  // 导入：读取文件夹或 ZIP，返回 pack.mcmeta、识别版本、文件清单与可解析配方。
  ipcMain.handle('import:open', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)!
    const picked = await dialog.showOpenDialog(win, {
      title:'导入数据包（文件夹或 ZIP）', properties:['openFile','openDirectory'],
      filters:[{ name:'数据包 ZIP', extensions:['zip'] }]
    })
    if (picked.canceled || !picked.filePaths[0]) return { ok:false, canceled:true }
    const chosen = picked.filePaths[0]
    try {
      let files:Map<string,Buffer>
      if (chosen.toLowerCase().endsWith('.zip')) files = await readZip(await readFile(chosen))
      else files = await readFolder(chosen)
      const metaBuf = files.get('pack.mcmeta')
      if (!metaBuf) return { ok:false, error:'未找到 pack.mcmeta，这不是有效的数据包。' }
      const meta = readPackMeta(metaBuf.toString('utf8'))
      const candidates = detectVersion(meta.pack_format)
      const recipes:Draft[] = []
      for (const [rel, buf] of files) {
        const m = /^data\/([^/]+)\/recipe\/(.+)\.json$/.exec(rel)
        if (!m) continue
        try { const d = parseRecipe(m[1], m[2], JSON.parse(buf.toString('utf8'))); if (d) recipes.push(d) } catch {}
      }
      return { ok:true, path: chosen, meta, candidates, fileCount: files.size,
        recipes, files: [...files.keys()] }
    } catch (e) {
      return { ok:false, error: (e as Error).message }
    }
  })

  // 另存：保留导入时的全部原始文件，用当前编辑的配方覆盖对应路径，不原地修改。
  ipcMain.handle('export:saveas', async (event, req:ExportRequest & { baseFiles?:Record<string,string> }) => {
    const win = BrowserWindow.fromWebContents(event.sender)!
    const picked = await dialog.showOpenDialog(win, {
      title:'选择另存位置', properties:['openDirectory','createDirectory']
    })
    if (picked.canceled || !picked.filePaths[0]) return { ok:false, canceled:true }
    const target = join(picked.filePaths[0], req.suggestedName)
    try {
      assertSafeTarget(target, existsSync)
      const files = buildPack(req)
      // 合并原始文件（base64 传入），编辑过的配方路径以新内容为准。
      if (req.baseFiles) for (const [rel, b64] of Object.entries(req.baseFiles)) {
        if (!files.has(rel)) files.set(rel, Buffer.from(b64, 'base64'))
      }
      await writeFiles(target, files)
      return { ok:true, path: target, count: files.size }
    } catch (e) {
      return { ok:false, error: (e as Error).message }
    }
  })
}

// 把数据包内配方 JSON 解析成可编辑草稿；不支持的配方类型返回 null（保留原文件）。
function parseRecipe(namespace:string, name:string, json:any):Draft | null {
  if (!json || typeof json !== 'object') return null
  const result = json.result
  if (!result || typeof result.id !== 'string') return null
  const count = Number.isInteger(result.count) ? result.count : 1
  const slots = Array(9).fill('')
  const itemOf = (x:any) => typeof x === 'string' ? x : (x && typeof x.item === 'string' ? x.item : '')
  if (json.type === 'minecraft:crafting_shapeless' && Array.isArray(json.ingredients)) {
    json.ingredients.slice(0,9).forEach((ing:any, i:number) => { slots[i] = itemOf(ing) })
    return { namespace, name, kind:'shapeless', slots, result: result.id, count }
  }
  if (json.type === 'minecraft:crafting_shaped' && Array.isArray(json.pattern)) {
    const key = json.key || {}
    json.pattern.slice(0,3).forEach((row:string, r:number) => {
      for (let c=0;c<3;c++) { const sym = row[c]; if (sym && sym!==' ') slots[r*3+c] = itemOf(key[sym]) }
    })
    return { namespace, name, kind:'shaped', slots, result: result.id, count }
  }
  return null
}
