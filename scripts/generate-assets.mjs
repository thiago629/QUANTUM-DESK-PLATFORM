// Genera iconos, logotipo circular, mascota e imagen social a partir de los originales de /assets.
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const BG = '#0B0E14', MARK = '<path fill="#C8D0DA" d="M698 602A238 238 0 1 0 617 667L578 626A183 183 0 1 1 660 562Z"/><path fill="#C8D0DA" d="M405 455h54v103h-54zM485 406h54v152h-54zM565 352h54v179h-54z"/><path fill="#00E5FF" d="M552 558h67l128 135h-67z"/>'
const circle = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="152 100 720 720"><circle cx="512" cy="460" r="352" fill="${BG}" stroke="#2A3446" stroke-width="12"/>${MARK}</svg>`
const logo = 'assets/logo-original.png', crop = (pad) => sharp(logo).extract({ left: 512 - pad, top: 460 - pad, width: pad * 2, height: pad * 2 })
for (const app of ['platform', 'website']) {
  const out = `apps/${app}/public`
  mkdirSync(`${out}/icons`, { recursive: true })
  writeFileSync(`${out}/logo-circle.svg`, circle); writeFileSync(`${out}/favicon.svg`, circle)
  for (const s of [192, 512]) await crop(310).resize(s).png({ compressionLevel: 9, palette: true }).toFile(`${out}/icons/icon-${s}.png`)
  await crop(400).resize(512).png({ compressionLevel: 9, palette: true }).toFile(`${out}/icons/maskable-512.png`)
  await crop(330).resize(180).png({ palette: true }).toFile(`${out}/icons/apple-touch-icon.png`)
  await sharp('assets/mascota-original.png').resize(540).webp({ quality: 82 }).toFile(`${out}/mascota.webp`)
  await sharp('assets/mascota-original.png').extract({ left: 122, top: 130, width: 620, height: 620 }).resize(256).webp({ quality: 84 }).toFile(`${out}/mascota-cara.webp`)
}
const mark = await sharp(logo).extract({ left: 180, top: 190, width: 664, height: 640 }).resize({ height: 560 }).toBuffer()
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0a0d12' } }).composite([{ input: mark, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile('apps/website/public/og.png')
console.log('Recursos generados')
