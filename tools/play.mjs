// Exercise a real-time round through the actual keyboard and shop. Read-only QA telemetry.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const url = process.env.PREVIEW || 'http://127.0.0.1:5197/?qa=1';
const hero = process.env.HERO || 'storm';
const folder = '.artifacts/round-' + hero;
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(2500);
page.on('pageerror', (e) => console.error(e.message));
const press = (k) => page.keyboard.press(k);
let keys = [],
  lastShop = 0,
  captures = 0;
const log = [];
try {
  await page.goto(url);
  await page.locator('nav .music').click();
  await page.locator('[data-id="' + hero + '"]').click();
  await page.locator('[data-a=trial]').click();
  await page.waitForSelector('#game:visible');
  const start = Date.now();
  while (Date.now() - start < 145000) {
    const r = await page.evaluate(() => {
      const { s, panel } = window.qa,
        p = s.player;
      const closest = (arr) =>
        arr.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const elite = closest(s.enemies.filter((e) => e.elite));
      const rune = closest(
        s.drops.filter((d) => d.kind !== 'xp' && (d.kind !== 'heal' || p.hp < p.maxHp * 0.8))
      );
      const range = (e) => Math.hypot(p.x - e.x, p.y - e.y);
      const towards = (e) => Math.atan2(e.y - p.y, e.x - p.x);
      let a = s.time * 0.87 + Math.PI * 0.5;
      if (Math.hypot(p.x, p.y) > 420) a = towards({ x: 0, y: 0 });
      if (rune && range(rune) < 280) a = towards(rune);
      if (elite) a = towards(elite) + Math.max(0, Math.min(2.9, Math.PI - range(elite) / 120));
      const threat = s.zones.some((z) => z.left < 0.45);
      if (threat && elite) a = towards(elite) + 1.57;
      const x = Math.cos(a),
        y = Math.sin(a);
      return {
        t: s.time,
        status: s.status,
        panel,
        level: s.level,
        hp: Math.ceil(p.hp),
        gold: s.gold,
        items: s.items,
        kills: s.kills,
        direction: [x > 0.4 ? 'd' : x < -0.4 ? 'a' : null, y > 0.4 ? 's' : y < -0.4 ? 'w' : null].filter(
          Boolean
        ),
        ult: p.charge === 100,
        dash: threat && !p.dashCd,
        shop: document.querySelector('#next').classList.contains('lit'),
        rec: s.choices.findIndex((c) => c.recommended) + 1,
      };
    });
    if (r.t >= captures * 12 || r.status === 'lost' || r.status === 'won') {
      log.push(r);
      console.log(r.status, r.t.toFixed(1), r.hp, r.kills, r.level, r.items.join(','));
      await page.screenshot({ path: folder + '/' + captures + '.jpg', quality: 86 });
      captures++;
    }
    if (['won', 'lost'].includes(r.status)) break;
    if (r.status !== 'playing' || r.panel || (r.shop && r.t - lastShop > 0.35)) {
      for (const k of keys) await page.keyboard.up(k);
      keys = [];
      if (r.status === 'levelup') await press(String(r.rec));
      else if (r.status === 'evolution') await press('Escape');
      else if (r.panel === 'shop') {
        const btn = page.locator('.forge button:enabled').first();
        if (await btn.count()) await btn.click();
        else {
          await press('b');
          lastShop = r.t;
        }
      } else if (r.panel) await press('Escape');
      else if (r.shop) await press('b');
    } else {
      for (const k of keys) if (!r.direction.includes(k)) await page.keyboard.up(k);
      for (const k of r.direction) if (!keys.includes(k)) await page.keyboard.down(k);
      keys = r.direction;
      if (r.ult) await press('r');
      if (r.dash) await press('Space');
    }
    await page.waitForTimeout(155);
  }
  await writeFile(folder + '/report.json', JSON.stringify(log, null, 2));
  if (!['won', 'lost'].includes(log.at(-1)?.status)) throw new Error('Timed out before results');
} finally {
  await browser.close();
}
