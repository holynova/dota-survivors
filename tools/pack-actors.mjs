import sharp from 'sharp';
const art = (name) => sharp('.artifacts/6.83d/' + name + '.png');
const dir = 'public/dota/';
await art('lane')
  .webp({ quality: 92 })
  .toFile(dir + 'lane.webp');
for (const [sheet, ids] of [
  ['icons', 'Nbbc Nbrn Hmbr A05G A047 A026 A2O2 A020 I0AW'],
  ['extra', 'Opgh U00F edry A0S1 A0E2 A06I A06K A06D A0FL'],
]) {
  for (const [i, id] of ids.split(' ').entries()) {
    await art(sheet)
      .extract({
        left: (i % 3) * 418 + 6,
        top: Math.floor(i / 3) * 418 + 6,
        width: 406,
        height: 406,
      })
      .resize(i < 3 ? 184 : 96)
      .webp({ quality: 94 })
      .toFile(dir + id + '.webp');
  }
}
// Fixed cell metrics keep the feet on the ground even when weapons are raised.
const rows = [
  ['heroes', 0, 345, [0, 354, 738, 1077, 1448]],
  ['heroes', 345, 707, [0, 335, 695, 1051, 1448]],
  ['heroes', 707, 1086, [0, 337, 697, 1061, 1448]],
  ['mobs', 0, 309, [0, 276, 584, 971]],
  ['mobs', 309, 636, [0, 275, 580, 971]],
  ['mobs', 636, 964, [0, 288, 573, 971]],
  ['mobs', 964, 1286, [0, 278, 573, 971]],
  ['mobs', 1286, 1619, [0, 275, 554, 971]],
  ['bosses', 0, 427, [0, 373, 800, 1254]],
  ['bosses', 427, 825, [0, 355, 738, 1254]],
  ['bosses', 825, 1254, [0, 380, 772, 1254]],
  ['ally', 0, 461, [0, 433, 918, 1536]],
  ['ally', 461, 1024, [0, 480, 971, 1536]],
];
const layers = [];
for (const [y, [sheet, top, bottom, cols]] of rows.entries()) {
  for (let x = 0; x < 4; x++) {
    const j = cols.length === 5 ? x : [0, 1, 0, 2][x];
    const w = cols[j + 1] - cols[j],
      h = bottom - top;
    const { data, info } = await art(sheet)
      .extract({ left: cols[j], top, width: w, height: h })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let l = w,
      r = 0,
      t = h,
      b = 0;
    for (let n = 0; n < data.length; n += 4) {
      if (data[n + 3] < 60) data[n + 3] = 0;
      if (data[n + 3] < 180) continue;
      const xx = (n / 4) % w,
        yy = Math.floor(n / 4 / w);
      l = Math.min(l, xx);
      r = Math.max(r, xx);
      t = Math.min(t, yy);
      b = Math.max(b, yy);
    }
    const { data: input, info: size } = await sharp(data, { raw: info })
      .extract({ left: l, top: t, width: r - l + 1, height: b - t + 1 })
      .resize(178, 128, { fit: 'inside' })
      .webp({ lossless: true })
      .toBuffer({ resolveWithObject: true });
    const offset = x === 3 ? { 5: -18, 8: -3, 9: -25, 10: -11, 11: 25 }[y] || 0 : 0;
    layers.push({
      input,
      top: y * 128 + 128 - size.height,
      left:
        x * 192 +
        Math.max(0, Math.min(192 - size.width, Math.floor((192 - size.width) / 2) + offset)),
    });
  }
}
await sharp({
  create: { width: 768, height: rows.length * 128, channels: 4, background: '#00000000' },
})
  .composite(layers)
  .webp({ quality: 95, alphaQuality: 100 })
  .toFile(dir + 'units.webp');
await sharp(dir + 'units.webp')
  .resize(300)
  .flatten({ background: '#607654' })
  .png()
  .toFile('.artifacts/6.83d/check.png');
