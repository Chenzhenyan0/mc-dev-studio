import { z } from 'zod'
import { shortId, stack, versions } from './versions'

export const draftSchema = z.object({
  namespace:z.string().max(64),name:z.string().max(160),kind:z.enum(['shapeless','shaped']),
  slots:z.array(z.string().max(128)).length(9),result:z.string().max(128),count:z.number()
})
export type Draft = z.infer<typeof draftSchema>
export function sample():Draft {
  return {namespace:'workshop',name:'amethyst_gift',kind:'shapeless',
    slots:['','','','amethyst_shard','gold_ingot','','','',''],result:'golden_apple',count:1}
}
export const pathFor = (d:Draft) => `data/${d.namespace}/recipe/${d.name}.json`
export const reserved = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i
export const validPart = (s:string) => /^[a-z0-9._-]+$/.test(s) && !reserved.test(s) && !s.endsWith('.')
export const validSpace = (s:string) => validPart(s) && s.length<=64
export type Ingredient = string | {item:string}
export function compile(d:Draft, version:string):{json:Record<string,unknown>|null,errors:string[]} {
  const profile = versions.find(v=>v.id===version)
  if(!profile) return {json:null, errors:['请选择支持的 Java 版正式版本。']}
  const errors:string[] = []
  if(!validSpace(d.namespace)) errors.push('命名空间：使用小写英文、数字、下划线、点或短横线，避开设备名和结尾的点。')
  if(!d.name.split('/').every(validPart) || d.name.length>160) errors.push('配方名：请用小写英文、数字、_、- 或点，子目录以 / 分隔，不能使用空段或设备名。')
  const cells = d.slots.filter(Boolean)
  if(d.slots.length!==9 || !cells.length) errors.push('请在工作台中放入至少一种材料。')
  d.slots.forEach((s,i)=>{if(s && !stack(s,version)) errors.push(`第 ${i+1} 格：${s} 不是 ${version} 的可用原版物品。`)})
  const max = stack(d.result,version)
  if(!max) errors.push(`产物：请选择 ${version} 中存在的原版物品（不含空气）。`)
  else if(!Number.isInteger(d.count) || d.count<1 || d.count>max) errors.push(`产物数量：请输入 1 至 ${max} 之间的整数。`)
  if(errors.length) return {json:null,errors}
  const result = {id:`minecraft:${shortId(d.result)}`,count:d.count}
  const ingredient = (s:string):Ingredient => {
    const item = `minecraft:${shortId(s)}`
    return profile.format==='48' ? {item} : item
  }
  if(d.kind!=='shapeless') return compileShaped(d, version, profile.format)
  return {json:{type:'minecraft:crafting_shapeless',ingredients:cells.map(ingredient),result},errors}
}

function compileShaped(d:Draft, version:string, format:string):{json:Record<string,unknown>|null,errors:string[]} {
  const grid = d.slots.map(s=>s ? shortId(s) : '')
  const rows = [0,1,2].map(r=>grid.slice(r*3,r*3+3))
  const usedRows = rows.filter(r=>r.some(Boolean))
  const firstRow = rows.findIndex(r=>r.some(Boolean))
  const lastRow = rows.length - 1 - [...rows].reverse().findIndex(r=>r.some(Boolean))
  const cols = [0,1,2].filter(c=>rows.some(r=>r[c]))
  const firstCol = cols[0], lastCol = cols[cols.length-1]
  if(firstRow<0) return {json:null,errors:['请在工作台中放入至少一种材料。']}
  const letters = 'ABCDEFGHI'
  const key:Record<string,Ingredient> = {}
  const symbols:Record<string,string> = {}
  let next = 0
  const pattern = rows.slice(firstRow, lastRow+1).map(r => {
    let line = ''
    for(let c=firstCol; c<=lastCol; c++) {
      const item = r[c]
      if(!item) { line += ' '; continue }
      if(!symbols[item]) { const s = letters[next++]; symbols[item] = s; key[s] = format==='48' ? {item:`minecraft:${item}`} : `minecraft:${item}` }
      line += symbols[item]
    }
    return line
  })
  const result = {id:`minecraft:${shortId(d.result)}`,count:d.count}
  return {json:{type:'minecraft:crafting_shaped',pattern,key,result},errors:[]}
}
