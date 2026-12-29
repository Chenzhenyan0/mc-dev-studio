export interface VirtualFile {
  path: string
  text?: string
  base64?: string
  mediaType?: string
}

export function textFile(path: string, text: string): VirtualFile {
  return { path, text, mediaType: 'text/plain' }
}

export function jsonFile(path: string, value: unknown): VirtualFile {
  return { path, text: JSON.stringify(value, null, 2) + '\n', mediaType: 'application/json' }
}

export function pngFile(path: string, base64: string): VirtualFile {
  return { path, base64, mediaType: 'image/png' }
}

export function sortedFiles(files: VirtualFile[]): VirtualFile[] {
  return [...files].sort((a, b) => {
    if (a.path === 'pack.mcmeta') return -1
    if (b.path === 'pack.mcmeta') return 1
    if (a.path === 'pack.png') return -1
    if (b.path === 'pack.png') return 1
    return a.path.localeCompare(b.path, 'en')
  })
}
