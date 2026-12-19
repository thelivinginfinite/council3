import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, normalizePath } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const path = name => resolve(root, name)
const artModule = normalizePath(path('src/art.js'))

// These edits apply to the in-memory build only. Fail loudly if an entry
// point changes instead of writing a page with missing assets.
function replaceOnce(text, match, replacement) {
  if (text.split(match).length !== 2) throw new Error('Expected one occurrence of ' + match)
  return text.replace(match, () => replacement)
}

// Executed in the browser. The same local object URL feeds both the
// preloader and the skill icons, so the sheet only needs embedding once.
function loadImages() {
  const data = document.getElementById('embedded-art')
  const images = {}
  for (const [key, base64] of Object.entries(JSON.parse(data.textContent))) {
    const raw = atob(base64)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
    images[key] = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  }
  data.remove()
  document.documentElement.style.setProperty('--embedded-skills', 'url(' + images.skills + ')')
  return images
}

const { output } = await build({
  root,
  configFile: false,
  logLevel: 'error',
  plugins: [{
    name: 'portable-art',
    enforce: 'pre',
    transform(source, id) {
      if (id !== artModule) return
      const code = replaceOnce(source, /['"]\.\/art\/['"]\s*\+\s*key\s*\+\s*['"]\.png['"]/, 'embedded[key]')
      return 'const embedded = (' + loadImages.toString() + ')()\n' + code
    },
  }],
  build: {
    write: false,
    copyPublicDir: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    rollupOptions: { input: path('src/main.js'), output: { inlineDynamicImports: true } },
  },
})
const script = output.find(item => item.type === 'chunk')
const style = output.find(item => item.fileName.endsWith('.css'))
if (output.length !== 2 || !script || !style || script.imports.length || !script.code.includes('embedded-art')) {
  throw new Error('Expected one self-contained game script and one stylesheet.')
}
const css = replaceOnce(style.source, /url\(['"]?\/art\/skills\.png['"]?\)/, 'var(--embedded-skills)')
if (/url\((?!['"]?data:)/i.test(css)) throw new Error('Found an external resource in the stylesheet.')

const images = {}
for (const key of ['knight', 'samurai', 'mage', 'skills']) {
  images[key] = await readFile(path('public/art/' + key + '.png'), 'base64')
}
const template = await readFile(path('index.html'), 'utf8')
const styled = replaceOnce(template, '</head>', '<style>' + css + '</style>\n</head>')
const html = replaceOnce(styled, '<script type="module" src="/src/main.js"></script>',
  '<script type="application/json" id="embedded-art">' + JSON.stringify(images) + '</script>\n' +
  '<script type="module">' + script.code.replace(/<\/script/gi, '<\\/script') + '</script>')
await writeFile(path('Aetherhold.html'), html)
console.log('Built Aetherhold.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')
