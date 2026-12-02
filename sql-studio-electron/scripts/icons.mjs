import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { Resvg } from '@resvg/resvg-js'

const logoSource = new URL('../../sql-studio-frontend/public/studio.svg', import.meta.url)

function renderPNG(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()
}

function macIconSVG(logo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>
      <linearGradient id="macIconBackground" x2="0" y2="1">
        <stop stop-color="#e2e2e2"/>
        <stop offset="1" stop-color="#bcbcbc"/>
      </linearGradient>
    </defs>
    <rect x="96" y="96" width="832" height="832" rx="192" fill="url(#macIconBackground)" stroke="#f5f5f5" stroke-width="12"/>
    <g transform="translate(154 154) scale(.7)">${logo}</g>
  </svg>`
}

export function renderAppIcon(platform) {
  const source = readFileSync(logoSource, 'utf8')
  if (platform === 'darwin') return renderPNG(macIconSVG(source), 1024)
  // 收紧 Windows 小尺寸图标的透明留白，保留完整轮廓及阴影。
  const svg = platform === 'win32' ? source.replace(/viewBox="[^"]+"/, 'viewBox="83 -2 520 520"') : source
  return renderPNG(svg, 1024)
}

function writeMacIcon(outputPath) {
  const svg = macIconSVG(readFileSync(logoSource, 'utf8'))
  const temporary = mkdtempSync(path.join(tmpdir(), 'sql-studio-mac-icon-'))
  try {
    const iconset = path.join(temporary, 'mac.iconset')
    mkdirSync(iconset)
    for (const size of [16, 32, 128, 256, 512]) {
      const name = `icon_${size}x${size}`
      writeFileSync(path.join(iconset, `${name}.png`), renderPNG(svg, size))
      writeFileSync(path.join(iconset, `${name}@2x.png`), renderPNG(svg, size * 2))
    }
    execFileSync('/usr/bin/iconutil', ['--convert', 'icns', '--output', outputPath, iconset])
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}

export function writeAppIcons() {
  const directory = fileURLToPath(new URL('../build/icons/', import.meta.url))
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'icon.png'), renderAppIcon())
  writeFileSync(path.join(directory, 'windows-icon.png'), renderAppIcon('win32'))
  if (process.platform === 'darwin') writeMacIcon(path.join(directory, 'mac-icon.icns'))
}
