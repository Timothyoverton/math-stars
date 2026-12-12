// Canvas-drawn label textures for the gate panels (no font download, no image
// asset). Cached by text+colour; the cache is small because lanes repeat.
import * as THREE from 'three'

const cache = new Map()

export function labelTexture(text, color, w = 384, h = 224, fontPx = 120) {
  const key = `${color}|${w}x${h}|${text}`
  let t = cache.get(key)
  if (t) return t
  if (cache.size > 300) {
    for (const v of cache.values()) v.dispose()
    cache.clear()
  }
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const r = 36
  g.fillStyle = color
  g.beginPath()
  g.roundRect(4, 4, c.width - 8, c.height - 8, r)
  g.fill()
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.roundRect(22, 22, c.width - 44, c.height - 44, r - 12)
  g.fill()
  g.fillStyle = '#1f2540'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let size = fontPx
  g.font = `800 ${size}px system-ui, sans-serif`
  while (g.measureText(text).width > c.width - 70 && size > 28) {
    size -= 6
    g.font = `800 ${size}px system-ui, sans-serif`
  }
  g.fillText(text, c.width / 2, c.height / 2 + 6)
  t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  cache.set(key, t)
  return t
}
