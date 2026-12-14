import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { strToU8, zipSync } from 'fflate';

const { output } = await build({ configFile: fileURLToPath(new URL('./vite.config.mjs', import.meta.url)) });
const files = {};
for (const item of output) {
  const data = item.type === 'asset' ? item.source : item.code;
  files[item.fileName] = typeof data === 'string' ? strToU8(data) : data;
}
const archive = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) });
await writeFile(new URL('./dist.zip', import.meta.url), archive);

// Also provide a self-contained copy for coaches opening the board offline.
const source = path => new TextDecoder().decode(files[path]);
const html = source('index.html')
  .replace(/<script [^>]*src="\.\/([^"]+)"[^>]*><\/script>/g,
    (_, path) => `<script type="module">${source(path).replaceAll('</script', '<\\/script')}</script>`)
  .replace(/<link [^>]*href="\.\/([^"]+\.css)"[^>]*>/g,
    (_, path) => `<style>${source(path)}</style>`);
await writeFile(new URL('./basketball.html', import.meta.url), html);
console.log('已生成 dist.zip 和 basketball.html');
