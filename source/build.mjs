// Joins the sources of each page into one async function, minifies it and writes one HTML file. `--readable` skips minifying.
import fs from 'fs'; import zlib from 'zlib'; import { transform } from 'esbuild';
const here = new URL('./', import.meta.url), read = f => fs.readFileSync(new URL(f, here), 'utf8');
// The page `game` becomes index.html.
const PAGES = {
  game: ['quality', 'math', 'sea/world', 'sea/props', 'sea/train', 'shaders', 'sea/shaders', 'sea/motion', 'sea/figure', 'sea/scene', 'render', 'page', 'sea/story', 'sea/sound', 'sea/main'],
  lake: ['quality', 'math', 'lake/world', 'shaders', 'lake/shaders', 'lake/shots', 'lake/scene', 'render', 'page', 'lake/main'],
};
for (const [page, files] of Object.entries(PAGES)) {
  let js = files.map(f => read(`src/${f}.js`)).join('\n');
  js = `(async()=>{try{await(async()=>{${js}\n})()}catch(e){console.error(e);const $=i=>document.getElementById(i);$('load').hidden=true;$('err').hidden=false;$('errT').textContent='啟動失敗';$('errP').textContent='重新整理頁面會用較低的畫質再試一次。（'+String(e&&e.message||e)+'）'}})()`;
  if (!process.argv.includes('--readable')) {
    // Shader strings: drop comments and the spaces WGSL does not need.
    js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, s) => '`' + s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}();,:=<>+*/|&]) ?/g, '$1').trim() + '`');
    js = (await transform(js, { minify: true, target: 'es2022', charset: 'utf8' })).code.trim();
  }
  const html = read(`${page}.html`).replace('/*SCRIPT*/', () => js.replace(/<\/script/g, '<\\/script')), out = page === 'game' ? 'index.html' : `${page}.html`;
  fs.writeFileSync(new URL(`../${out}`, here), html);
  console.log(`${out} ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, gzip ${(zlib.gzipSync(html).length / 1024).toFixed(1)} KB`);
}
