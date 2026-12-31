import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, resolve } from 'node:path'
import JSZip from 'jszip'
import { safeJoin, readFolder, readZip, DEFAULT_MAX_TOTAL_BYTES } from './archive'
import { buildPack } from './pack'
import { buildImportedProject } from './importer'
import { parseProjectFile, serializeProject } from '../shared/domain/projectFile'
import { validateProjectName } from '../shared/domain/paths'
import { projectFunctions, validateProject } from '../shared/domain/project'
import type { Project } from '../shared/domain/types'
import type { ExportSuccess, ModuleExportSuccess } from '../shared/ipc'
import type { VirtualFile } from '../shared/modules/virtual'

export const MAX_PROJECT_FILE_BYTES = 256 * 1024 * 1024
export const MAX_ZIP_FILE_BYTES = 256 * 1024 * 1024

function errno(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : undefined
}

async function requireDirectory(path: string, label: string): Promise<void> {
  let info
  try {
    info = await stat(path)
  } catch {
    throw new Error(`${label}不存在：${path}`)
  }
  if (!info.isDirectory()) throw new Error(`${label}不是文件夹：${path}`)
}

async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch (error) {
    if (errno(error) === 'ENOENT') return false
    throw error
  }
}

function successPayload(project: Project, targetPath: string, built: ReturnType<typeof buildPack>): ExportSuccess {
  const validation = validateProject(project)
  return {
    ok: true,
    path: targetPath,
    fileCount: built.files.size,
    recipeCount: built.generatedPaths.filter(path => /^data\/[^/]+\/recipes?\//.test(path)).length,
    functionCount: projectFunctions(project).length,
    preservedCount: built.preservedPaths.length,
    warnings: [...new Set(validation.warnings.map((issue) => issue.message))]
  }
}

function exportError(error: unknown): never {
  const code = errno(error)
  if (code === 'EACCES' || code === 'EPERM') throw new Error('没有权限写入所选位置，请换一个文件夹，或检查该位置是否被其他程序占用。')
  if (code === 'ENOSPC') throw new Error('磁盘空间不足，无法写入导出文件。')
  if (error instanceof Error) throw error
  throw new Error(String(error))
}

/** Write a new data-pack folder inside parentDir; never overwrites an existing folder. */
export async function writeFolderExport(parentDir: string, folderName: string, project: Project): Promise<ExportSuccess> {
  const nameError = validateProjectName(folderName)
  if (nameError) throw new Error(`导出文件夹名无效：${nameError}`)
  const parent = resolve(parentDir)
  await requireDirectory(parent, '导出位置')
  const target = join(parent, folderName)
  if (await exists(target)) {
    throw new Error(`目标文件夹已存在：${target}。为避免覆盖已有内容，请更换文件夹名称或选择其他位置。`)
  }
  const built = buildPack(project)
  const temp = join(parent, `.mcstudio-${randomUUID()}.tmp`)
  try {
    await mkdir(temp)
    for (const [rel, data] of built.files) {
      const full = safeJoin(temp, rel)
      await mkdir(dirname(full), { recursive: true })
      await writeFile(full, data)
    }
    if (await exists(target)) throw new Error(`目标文件夹已存在：${target}。为避免覆盖已有内容，请更换名称。`)
    await rename(temp, target)
    return successPayload(project, target, built)
  } catch (error) {
    await rm(temp, { recursive: true, force: true }).catch(() => undefined)
    exportError(error)
  }
}

/** Write a standard data-pack ZIP. If the dialog confirmed overwrite, replace the file safely via a temp file. */
export async function writeZipExport(targetPath: string, project: Project): Promise<ExportSuccess> {
  if (!targetPath || !targetPath.trim()) throw new Error('请选择 ZIP 保存路径。')
  const target = isAbsolute(targetPath) ? targetPath : resolve(targetPath)
  const parent = dirname(target)
  await requireDirectory(parent, 'ZIP 保存目录')
  if (await exists(target)) {
    const info = await stat(target)
    if (info.isDirectory()) throw new Error(`ZIP 保存路径是一个文件夹，请更换文件名：${target}`)
  }
  const built = buildPack(project)
  const zip = new JSZip()
  const fixedDate = new Date('2026-01-01T00:00:00.000Z')
  for (const [rel, data] of built.files) zip.file(rel, data, { date: fixedDate, createFolders: false })
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'UNIX' })
  const temp = join(parent, `.mcstudio-${randomUUID()}.zip.tmp`)
  try {
    await writeFile(temp, buffer)
    if (await exists(target)) await unlink(target)
    await rename(temp, target)
    return successPayload(project, target, built)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    exportError(error)
  }
}

export async function saveProjectToFile(project: Project, targetPath: string): Promise<{ path: string; savedAt: string }> {
  if (!targetPath || !targetPath.trim()) throw new Error('请选择项目保存路径。')
  const target = isAbsolute(targetPath) ? targetPath : resolve(targetPath)
  const parent = dirname(target)
  await requireDirectory(parent, '项目保存目录')
  if (await exists(target)) {
    const info = await stat(target)
    if (info.isDirectory()) throw new Error(`项目保存路径是一个文件夹，请更换文件名：${target}`)
  }
  const text = serializeProject(project)
  const temp = join(parent, `.mcstudio-${randomUUID()}.tmp`)
  try {
    await writeFile(temp, text, 'utf8')
    if (await exists(target)) await unlink(target)
    await rename(temp, target)
    return { path: target, savedAt: new Date().toISOString() }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    exportError(error)
  }
}

export async function loadProjectFromFile(path: string): Promise<Project> {
  const target = isAbsolute(path) ? path : resolve(path)
  let info
  try {
    info = await stat(target)
  } catch {
    throw new Error(`找不到项目文件：${target}`)
  }
  if (!info.isFile()) throw new Error('所选路径不是项目文件。')
  if (info.size > MAX_PROJECT_FILE_BYTES) throw new Error('项目文件超过 256 MB 上限，无法打开。')
  const buffer = await readFile(target)
  return parseProjectFile(buffer.toString('utf8'))
}

export async function importPackFromPath(path: string): Promise<Project> {
  const target = isAbsolute(path) ? path : resolve(path)
  let info
  try {
    info = await stat(target)
  } catch {
    throw new Error(`找不到要导入的数据包：${target}`)
  }
  if (info.isDirectory()) {
    const files = await readFolder(target)
    return buildImportedProject(files, target, basename(target))
  }
  if (info.isFile() && extname(target).toLowerCase() === '.zip') {
    if (info.size > MAX_ZIP_FILE_BYTES) throw new Error('ZIP 文件超过 256 MB 上限，无法导入。')
    const buffer = await readFile(target)
    const files = await readZip(buffer)
    const stem = basename(target, extname(target))
    return buildImportedProject(files, target, stem)
  }
  throw new Error('请选择数据包文件夹或 .zip 压缩包。')
}

function materializeVirtualFile(file: VirtualFile): Buffer {
  if (typeof file.text === 'string') return Buffer.from(file.text, 'utf8')
  if (typeof file.base64 === 'string') return Buffer.from(file.base64, 'base64')
  throw new Error(`生成文件缺少内容：${file.path}`)
}

function uniqueVirtualFiles(files: VirtualFile[]): Map<string, Buffer> {
  const map = new Map<string, Buffer>()
  for (const file of files) {
    safeJoin('root', file.path)
    const rel = file.path.replace(/\\/g, '/')
    if (map.has(rel)) throw new Error(`生成工程存在重复文件：${rel}`)
    map.set(rel, materializeVirtualFile(file))
  }
  return map
}

export async function writeVirtualFilesFolder(parentDir: string, folderName: string, files: VirtualFile[]): Promise<ModuleExportSuccess> {
  const nameError = validateProjectName(folderName)
  if (nameError) throw new Error(`导出文件夹名无效：${nameError}`)
  const parent = resolve(parentDir)
  await requireDirectory(parent, '导出位置')
  const target = join(parent, folderName)
  if (await exists(target)) throw new Error(`目标文件夹已存在：${target}。为避免覆盖已有内容，请更换名称或位置。`)
  const bundle = uniqueVirtualFiles(files)
  const temp = join(parent, `.mcstudio-${randomUUID()}.tmp`)
  try {
    await mkdir(temp)
    for (const [rel, data] of bundle) {
      const full = safeJoin(temp, rel)
      await mkdir(dirname(full), { recursive: true })
      await writeFile(full, data)
    }
    if (await exists(target)) throw new Error(`目标文件夹已存在：${target}。为避免覆盖已有内容，请更换名称。`)
    await rename(temp, target)
    return { ok: true, path: target, fileCount: bundle.size }
  } catch (error) {
    await rm(temp, { recursive: true, force: true }).catch(() => undefined)
    exportError(error)
  }
}

export async function writeVirtualFilesZip(targetPath: string, files: VirtualFile[]): Promise<ModuleExportSuccess> {
  if (!targetPath || !targetPath.trim()) throw new Error('请选择 ZIP 保存路径。')
  const target = isAbsolute(targetPath) ? targetPath : resolve(targetPath)
  const parent = dirname(target)
  await requireDirectory(parent, 'ZIP 保存目录')
  if (await exists(target)) {
    const info = await stat(target)
    if (info.isDirectory()) throw new Error(`ZIP 保存路径是一个文件夹，请更换文件名：${target}`)
  }
  const bundle = uniqueVirtualFiles(files)
  const zip = new JSZip()
  const fixedDate = new Date('2026-01-01T00:00:00.000Z')
  for (const [rel, data] of bundle) zip.file(rel, data, { date: fixedDate, createFolders: false })
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'UNIX' })
  const temp = join(parent, `.mcstudio-${randomUUID()}.zip.tmp`)
  try {
    await writeFile(temp, buffer)
    if (await exists(target)) await unlink(target)
    await rename(temp, target)
    return { ok: true, path: target, fileCount: bundle.size }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    exportError(error)
  }
}

export const MAX_IMPORT_TOTAL_BYTES = DEFAULT_MAX_TOTAL_BYTES
export { buildPack }
