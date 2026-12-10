import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

// 经典脚本可在 file:// 下执行。将所有依赖和样式写入同一文件，避开本地模块的跨域限制。
const { outputFiles } = await build({entryPoints:['src/main.ts'], outfile:'game.js', write:false,
  bundle:true, minify:true, format:'iife', target:'es2020', legalComments:'inline',
  define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'} })
const js=outputFiles.find(file=>file.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')
const css=outputFiles.find(file=>file.path.endsWith('.css'))?.text || ''
const base=await readFile('index.html','utf8')
const notice=await readFile('public/licenses/three.txt','utf8')
const isolated=base.replace('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src data:; media-src data: blob:">` )
const bundled=isolated.replace('</head>',()=>`<!-- Three.js\n${notice}\n-->\n<style>${css}</style></head>`).replace(/<script type="module" src="\/src\/main\.ts"><\/script>/,()=>`<script>${js}</script>`)
await writeFile('dist/game.html',bundled)
console.log(`已生成离线备份 dist/game.html（${(Buffer.byteLength(bundled)/1024/1024).toFixed(2)} MB）`)
