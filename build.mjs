import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
await mkdir('dist', {recursive:true});
await cp('public', 'dist', {recursive:true});
await build({entryPoints:['src/background.js','src/panel.js'], bundle:true, outdir:'dist', format:'esm', target:'es2022', minify:true});
const base = process.env.PAGES_URL || '';
if (base) {
  const manifest = JSON.parse(await readFile('dist/manifest.json','utf8'));
  const url = path => new URL(path, base.replace(/\/$/,'')+'/').href;
  manifest.icon = url(manifest.icon);
  manifest.background_url = url(manifest.background_url);
  manifest.action.icon = url(manifest.action.icon);
  manifest.action.popover = url(manifest.action.popover);
  await writeFile('dist/manifest.json', JSON.stringify(manifest,null,2));
}
