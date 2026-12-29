import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const OUT = resolve('build')
mkdirSync(OUT, { recursive: true })

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const name = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0)
  return Buffer.concat([length, name, data, crc])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function insideRoundedRect(x, y, width, height, radius) {
  if (x < 0 || y < 0 || x >= width || y >= height) return false
  const cx = Math.min(Math.max(x, radius), width - radius)
  const cy = Math.min(Math.max(y, radius), height - radius)
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

function insidePolygon(px, py, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function blend(target, offset, r, g, b, a = 255) {
  const inv = 1 - a / 255
  target[offset] = Math.round(r * (a / 255) + target[offset] * inv)
  target[offset + 1] = Math.round(g * (a / 255) + target[offset + 1] * inv)
  target[offset + 2] = Math.round(b * (a / 255) + target[offset + 2] * inv)
  target[offset + 3] = Math.min(255, Math.round(a + target[offset + 3] * inv))
}

function renderIcon(size = 256) {
  const buffer = Buffer.alloc(size * size * 4)
  const scale = size / 256
  const S = (v) => Math.round(v * scale)
  const top = [[128, 40], [214, 88], [128, 140], [42, 88]].map(([x, y]) => [S(x), S(y)])
  const left = [[42, 88], [128, 140], [128, 230], [42, 176]].map(([x, y]) => [S(x), S(y)])
  const right = [[214, 88], [128, 140], [128, 230], [214, 176]].map(([x, y]) => [S(x), S(y)])
  const shadow = [[53, 208], [128, 245], [205, 210], [128, 224]].map(([x, y]) => [S(x), S(y)])
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4
      if (!insideRoundedRect(x, y, size, size, S(44))) continue
      blend(buffer, offset, 18, 43, 32, 255)
      if ((x % S(16) === 0 || y % S(16) === 0) && x > S(10) && y > S(10)) blend(buffer, offset, 38, 72, 55, 22)
      if (insidePolygon(x, y, shadow)) blend(buffer, offset, 7, 19, 13, 80)
      if (insidePolygon(x, y, left)) {
        blend(buffer, offset, 131, 82, 49, 255)
        if (insidePolygon(x, y, [[S(54), S(105)], [S(86), S(123)], [S(86), S(138)], [S(54), S(120)]])) blend(buffer, offset, 76, 45, 27, 115)
        if (insidePolygon(x, y, [[S(104), S(158)], [S(124), S(169)], [S(124), S(190)], [S(104), S(179)]])) blend(buffer, offset, 86, 50, 30, 130)
      }
      if (insidePolygon(x, y, right)) {
        blend(buffer, offset, 104, 62, 38, 255)
        if (insidePolygon(x, y, [[S(160), S(121)], [S(194), S(104)], [S(194), S(119)], [S(160), S(137)]])) blend(buffer, offset, 64, 37, 23, 120)
        if (insidePolygon(x, y, [[S(146), S(175)], [S(174), S(160)], [S(174), S(183)], [S(146), S(198)]])) blend(buffer, offset, 140, 86, 51, 80)
      }
      if (insidePolygon(x, y, top)) {
        blend(buffer, offset, 90, 183, 112, 255)
        if (insidePolygon(x, y, [[S(78), S(86)], [S(128), S(59)], [S(166), S(79)], [S(120), S(105)]])) blend(buffer, offset, 116, 207, 136, 255)
        if (insidePolygon(x, y, [[S(137), S(100)], [S(183), S(82)], [S(202), S(88)], [S(152), S(111)]])) blend(buffer, offset, 71, 154, 92, 210)
        if (insidePolygon(x, y, [[S(95), S(111)], [S(112), S(119)], [S(100), S(127)], [S(84), S(119)]])) blend(buffer, offset, 63, 139, 81, 150)
      }
      if (insidePolygon(x, y, [[S(40), S(84)], [S(214), S(84)], [S(214), S(91)], [S(40), S(91)]])) blend(buffer, offset, 31, 66, 48, 35)
    }
  }
  // Thin border highlight.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!insideRoundedRect(x, y, size, size, S(44))) continue
      const edge = !insideRoundedRect(x - 1, y, size, size, S(44)) || !insideRoundedRect(x + 1, y, size, size, S(44)) ||
        !insideRoundedRect(x, y - 1, size, size, S(44)) || !insideRoundedRect(x, y + 1, size, size, S(44))
      if (edge) blend(buffer, (y * size + x) * 4, 84, 132, 104, 120)
    }
  }
  return buffer
}

function resizeNearest(src, sw, sh, dw, dh) {
  const out = Buffer.alloc(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.floor((x + 0.5) * sw / dw))
      const sy = Math.min(sh - 1, Math.floor((y + 0.5) * sh / dh))
      const si = (sy * sw + sx) * 4
      const di = (y * dw + x) * 4
      src.copy(out, di, si, si + 4)
    }
  }
  return out
}

const masterSize = 256
const master = renderIcon(masterSize)
const masterPng = encodePng(masterSize, masterSize, master)
writeFileSync(resolve(OUT, 'icon.png'), masterPng)

const sizes = [16, 24, 32, 48, 64, 128, 256]
const images = sizes.map((size) => {
  const rgba = size === masterSize ? master : resizeNearest(master, masterSize, masterSize, size, size)
  return { size, png: encodePng(size, size, rgba) }
})
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(images.length, 4)
const entries = Buffer.alloc(16 * images.length)
let offset = 6 + entries.length
images.forEach((image, index) => {
  const entry = index * 16
  entries[entry] = image.size >= 256 ? 0 : image.size
  entries[entry + 1] = image.size >= 256 ? 0 : image.size
  entries[entry + 2] = 0
  entries[entry + 3] = 0
  entries.writeUInt16LE(1, entry + 4)
  entries.writeUInt16LE(32, entry + 6)
  entries.writeUInt32LE(image.png.length, entry + 8)
  entries.writeUInt32LE(offset, entry + 12)
  offset += image.png.length
})
writeFileSync(resolve(OUT, 'icon.ico'), Buffer.concat([header, entries, ...images.map((image) => image.png)]))
console.log('Wrote build/icon.png and build/icon.ico', masterPng.length, 'bytes PNG')
