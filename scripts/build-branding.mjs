import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import QRCode from 'qrcode'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const output = path.join(root, 'public', 'branding')
const androidOutput = path.resolve(root, '..', 'LanWash-Android', 'app', 'src', 'business', 'assets', 'branding')
const clientUrl = 'https://www.rustore.ru/catalog/app/ru.lanwash.app?utm_source=lanwash_flyer'
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const qr = QRCode.create(clientUrl, { errorCorrectionLevel: 'H' })
const logo = `data:image/png;base64,${(await readFile(path.join(root, 'public', 'icons', 'icon-512.png'))).toString('base64')}`
const font = `data:font/woff2;base64,${(await readFile(path.join(root, 'public', 'fonts', 'manrope.woff2'))).toString('base64')}`

const formats = [
  { id: 'a4-landscape', short: 'A4', width: 297, height: 210 },
  { id: 'a5-portrait', short: 'A5', width: 148, height: 210 },
]
const designs = ['blue', 'light', 'dark']

function brand(x, y, size, color) {
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="${logo}"/>
    <text x="${x + size + 5}" y="${y + size * 0.7}" fill="${color}" font-size="${size * 0.55}" font-weight="800" letter-spacing="-0.35">LanWash.</text>`
}

function qrCode(x, y, size) {
  const modules = qr.modules.size
  const quiet = 4
  const scale = size / (modules + quiet * 2)
  let pathData = ''
  for (let row = 0; row < modules; row += 1) {
    for (let column = 0; column < modules; column += 1) {
      if (qr.modules.get(row, column)) {
        pathData += `M${x + (column + quiet) * scale},${y + (row + quiet) * scale}h${scale}v${scale}h-${scale}z`
      }
    }
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="2" fill="#fff"/><path d="${pathData}" fill="#111827"/>`
}

function steps(y, width, color, compact = false) {
  const items = ['Наведите камеру', 'Откройте RuStore', 'Установите LanWash']
  const start = compact ? 12 : 20
  const available = width - start * 2
  return items.map((item, index) => {
    const x = start + index * (available / 3)
    return `<g transform="translate(${x} ${y})">
      <circle cx="4" cy="4" r="4" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-opacity=".45"/>
      <text x="4" y="5.5" fill="${color}" font-size="3.8" font-weight="800" text-anchor="middle">${index + 1}</text>
      <text x="11" y="5.5" fill="${color}" font-size="${compact ? 3.25 : 4.1}" font-weight="650">${item}</text>
    </g>`
  }).join('')
}

function droplets(color, opacity = 0.12) {
  return `<g fill="${color}" opacity="${opacity}">
    <path d="M265 9c0 0-11 13-11 21a11 11 0 0 0 22 0c0-8-11-21-11-21Z"/>
    <circle cx="277" cy="67" r="8"/><circle cx="248" cy="75" r="4"/>
  </g>`
}

function blue(format) {
  const { width: w, height: h } = format
  const a4 = w > 200
  const content = a4 ? `
    ${brand(20, 17, 15, '#fff')}
    <text x="20" y="68" fill="#fff" font-size="17" font-weight="800" letter-spacing="-0.65">
      <tspan x="20">Мойка рядом.</tspan><tspan x="20" dy="20">Бонусы в кармане.</tspan>
    </text>
    <text x="20" y="119" fill="#fff" fill-opacity=".88" font-size="5.1" font-weight="500">
      <tspan x="20">Записывайтесь на мойку, копите бонусы</tspan><tspan x="20" dy="7">и управляйте визитами в одном приложении.</tspan>
    </text>
    <rect x="193" y="25" width="84" height="137" rx="8" fill="#fff"/>
    ${qrCode(202, 34, 66)}
    <text x="235" y="115" fill="#172033" font-size="5" font-weight="800" text-anchor="middle">Наведите камеру</text>
    <text x="235" y="125" fill="#5b6678" font-size="3.9" font-weight="550" text-anchor="middle">Скачайте LanWash</text>
    <text x="235" y="132" fill="#5b6678" font-size="3.9" font-weight="550" text-anchor="middle">в RuStore</text>
    <rect x="0" y="174" width="297" height="36" fill="#164fb9"/>
    ${steps(186, w, '#fff')}
    <text x="20" y="202" fill="#fff" fill-opacity=".72" font-size="3.3">Бесплатно · Android 8.0+</text>
    <text x="277" y="202" fill="#fff" fill-opacity=".85" font-size="3.3" font-weight="700" text-anchor="end">lanwash.ru</text>
  ` : `
    ${brand(16, 14, 13, '#fff')}
    <text x="16" y="52" fill="#fff" font-size="12.7" font-weight="800" letter-spacing="-0.45">
      <tspan x="16">Мойка рядом.</tspan><tspan x="16" dy="15">Бонусы в кармане.</tspan>
    </text>
    <rect x="22" y="80" width="104" height="101" rx="8" fill="#fff"/>
    ${qrCode(39, 87, 70)}
    <text x="74" y="168" fill="#172033" font-size="4.5" font-weight="800" text-anchor="middle">Наведите камеру</text>
    <text x="74" y="176" fill="#5b6678" font-size="3.6" font-weight="550" text-anchor="middle">Скачайте LanWash в RuStore</text>
    <rect x="0" y="188" width="148" height="22" fill="#164fb9"/>
    <text x="16" y="199" fill="#fff" font-size="3.4" font-weight="650">Бесплатно · Android 8.0+</text>
    <text x="132" y="199" fill="#fff" font-size="3.4" font-weight="700" text-anchor="end">lanwash.ru</text>
  `
  return `<rect width="${w}" height="${h}" fill="#2364e4"/>${droplets('#fff')}${content}`
}

function light(format) {
  const { width: w, height: h } = format
  const a4 = w > 200
  const content = a4 ? `
    ${brand(20, 17, 15, '#172033')}
    <text x="20" y="68" fill="#172033" font-size="16.5" font-weight="800" letter-spacing="-0.65">
      <tspan x="20">Чистая машина.</tspan><tspan x="20" dy="20">Выгода рядом.</tspan>
    </text>
    <text x="20" y="117" fill="#5b6678" font-size="5" font-weight="500">
      <tspan x="20">Мойки на карте, запись на удобное время,</tspan><tspan x="20" dy="7">бонусы и история визитов — уже в LanWash.</tspan>
    </text>
    <rect x="192" y="26" width="85" height="128" rx="8" fill="#2364e4"/>
    ${qrCode(201, 35, 67)}
    <text x="234.5" y="117" fill="#fff" font-size="5" font-weight="800" text-anchor="middle">Сканируйте QR</text>
    <text x="234.5" y="127" fill="#fff" fill-opacity=".86" font-size="3.8" font-weight="550" text-anchor="middle">Клиентское приложение</text>
    <text x="234.5" y="134" fill="#fff" fill-opacity=".86" font-size="3.8" font-weight="550" text-anchor="middle">в RuStore</text>
    <rect x="0" y="169" width="297" height="41" fill="#2364e4"/>
    ${steps(180, w, '#fff')}
    <text x="20" y="201" fill="#fff" fill-opacity=".76" font-size="3.3">Бесплатно · Android 8.0+</text>
    <text x="277" y="201" fill="#fff" font-size="3.3" font-weight="700" text-anchor="end">lanwash.ru</text>
  ` : `
    ${brand(16, 14, 13, '#172033')}
    <text x="16" y="52" fill="#172033" font-size="12.4" font-weight="800" letter-spacing="-0.45">
      <tspan x="16">Чистая машина.</tspan><tspan x="16" dy="15">Выгода рядом.</tspan>
    </text>
    <rect x="22" y="80" width="104" height="101" rx="8" fill="#2364e4"/>
    ${qrCode(39, 87, 70)}
    <text x="74" y="168" fill="#fff" font-size="4.5" font-weight="800" text-anchor="middle">Сканируйте QR</text>
    <text x="74" y="176" fill="#fff" fill-opacity=".86" font-size="3.5" font-weight="550" text-anchor="middle">Клиентское приложение в RuStore</text>
    <rect x="0" y="188" width="148" height="22" fill="#2364e4"/>
    <text x="16" y="199" fill="#fff" font-size="3.4" font-weight="650">Бесплатно · Android 8.0+</text>
    <text x="132" y="199" fill="#fff" font-size="3.4" font-weight="700" text-anchor="end">lanwash.ru</text>
  `
  return `<rect width="${w}" height="${h}" fill="#f5f8ff"/>${droplets('#2364e4', 0.08)}${content}`
}

function dark(format) {
  const { width: w, height: h } = format
  const a4 = w > 200
  const content = a4 ? `
    ${brand(20, 17, 15, '#fff')}
    <text x="20" y="68" fill="#fff" font-size="16.2" font-weight="800" letter-spacing="-0.6">
      <tspan x="20">Следующая мойка —</tspan><tspan x="20" dy="20">уже в LanWash.</tspan>
    </text>
    <text x="20" y="117" fill="#b9c9df" font-size="5" font-weight="500">
      <tspan x="20">Выберите мойку, запишитесь без звонка</tspan><tspan x="20" dy="7">и получайте бонусы за каждый визит.</tspan>
    </text>
    <rect x="193" y="26" width="84" height="128" rx="8" fill="#fff"/>
    ${qrCode(202, 35, 66)}
    <text x="235" y="113" fill="#172033" font-size="4.8" font-weight="800" text-anchor="middle">Чистая машина.</text>
    <text x="235" y="121" fill="#172033" font-size="4.8" font-weight="800" text-anchor="middle">Выгода рядом.</text>
    <text x="235" y="134" fill="#5b6678" font-size="3.4" font-weight="550" text-anchor="middle">Сканируйте QR — скачайте в RuStore</text>
    <path d="M0 174H297" stroke="#8aafff" stroke-opacity=".35"/>
    ${steps(184, w, '#e8edf5')}
    <text x="20" y="202" fill="#91a4bf" font-size="3.3">Бесплатно · Android 8.0+</text>
    <text x="277" y="202" fill="#8aafff" font-size="3.3" font-weight="700" text-anchor="end">lanwash.ru</text>
  ` : `
    ${brand(16, 14, 13, '#fff')}
    <text x="16" y="52" fill="#fff" font-size="11.2" font-weight="800" letter-spacing="-0.4">
      <tspan x="16">Следующая мойка —</tspan><tspan x="16" dy="14">уже в LanWash.</tspan>
    </text>
    <rect x="22" y="80" width="104" height="101" rx="8" fill="#fff"/>
    ${qrCode(39, 87, 70)}
    <text x="74" y="163" fill="#172033" font-size="4.3" font-weight="800" text-anchor="middle">Чистая машина.</text>
    <text x="74" y="170" fill="#172033" font-size="4.3" font-weight="800" text-anchor="middle">Выгода рядом.</text>
    <text x="74" y="177" fill="#5b6678" font-size="3.1" font-weight="550" text-anchor="middle">Сканируйте QR — скачайте в RuStore</text>
    <path d="M0 188H148" stroke="#8aafff" stroke-opacity=".35"/>
    <text x="16" y="200" fill="#91a4bf" font-size="3.4" font-weight="650">Бесплатно · Android 8.0+</text>
    <text x="132" y="200" fill="#8aafff" font-size="3.4" font-weight="700" text-anchor="end">lanwash.ru</text>
  `
  return `<rect width="${w}" height="${h}" fill="#101d34"/>
    <text x="${a4 ? 12 : 88}" y="${a4 ? 164 : 155}" fill="#8aafff" opacity=".045" font-size="${a4 ? 68 : 54}" font-weight="800">LW</text>
    ${content}`
}

const renderers = { blue, light, dark }
const temporary = await mkdtemp(path.join(tmpdir(), 'lanwash-branding-'))
await mkdir(output, { recursive: true })
if (existsSync(path.resolve(root, '..', 'LanWash-Android'))) await mkdir(androidOutput, { recursive: true })

try {
  for (const design of designs) {
    for (const format of formats) {
      const id = `lanwash-${design}-${format.id}`
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${format.width}mm" height="${format.height}mm" viewBox="0 0 ${format.width} ${format.height}">
        <style>@font-face{font-family:Manrope;src:url('${font}') format('woff2');font-weight:200 800}text{font-family:Manrope,Arial,sans-serif}</style>
        ${renderers[design](format)}
      </svg>`
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${format.width}mm ${format.height}mm;margin:0}html,body{margin:0;width:${format.width}mm;height:${format.height}mm}svg{display:block}</style></head><body>${svg}</body></html>`
      const htmlPath = path.join(temporary, `${id}.html`)
      const pdfPath = path.join(output, `${id}.pdf`)
      const pngPath = path.join(output, `${id}.png`)
      await writeFile(htmlPath, html)
      execFileSync(chrome, ['--headless', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`], { stdio: 'ignore' })
      execFileSync('pdftoppm', ['-singlefile', '-png', '-scale-to', '1400', pdfPath, pngPath.slice(0, -4)])
      if (existsSync(path.resolve(root, '..', 'LanWash-Android'))) {
        await copyFile(pdfPath, path.join(androidOutput, `${id}.pdf`))
        await copyFile(pngPath, path.join(androidOutput, `${id}.png`))
      }
      console.log(`${id}: PDF + PNG`)
    }
  }
} finally {
  await rm(temporary, { recursive: true, force: true })
}
