import { build } from 'esbuild'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'

/** Builds the page into dist/: plain files that any static host can serve. */
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
// Pictures are optional. The page is told which ones exist, so it never asks for one that is missing.
const images = existsSync('images') ? readdirSync('images').filter(f => /\.(png|jpg|webp)$/i.test(f)) : []
if (images.length) cpSync('images', 'dist/images', { recursive: true })
await build({
  entryPoints: ['ui/app.ts', 'ui/style.css'], outdir: 'dist', bundle: true, minify: true, target: 'es2022', format: 'esm',
  loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]', define: { IMAGES: JSON.stringify(images) },
})
cpSync('ui/index.html', 'dist/index.html')
console.log(`Built dist/ with ${images.length} pictures`)
