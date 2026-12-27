import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
const root = new URL('../dist/', import.meta.url);
const get = (path, encoding = 'utf8') => readFile(new URL(path, root), encoding);
let html = await get('index.html');
const assets = {};
for (const dir of ['dota', 'audio']) {
  await cp(new URL('../public/' + dir, import.meta.url), new URL(dir, root), { recursive: true });
  for (const file of await readdir(new URL(dir + '/', root))) {
    const name = dir + '/' + file;
    assets[name] =
      'data:' +
      (dir === 'dota' ? 'image/webp' : 'audio/mpeg') +
      ';base64,' +
      (await get(name, 'base64'));
  }
}
const css = await get(html.match(/href="([^"]+\.css)"/)[1]);
const js = await get(html.match(/src="([^"]+\.js)"/)[1]);
html = html
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script [^>]+><\/script>/, '')
  .replace(
    '</body>',
    () =>
      '<script>window.__assets=' +
      JSON.stringify(assets) +
      '</script><script type="module">' +
      js +
      '</script></body>',
  );
await writeFile(new URL('DotA幸存者.html', root), html);
console.log('Offline game ready', Math.round(Buffer.byteLength(html) / 1024) + ' KiB');
