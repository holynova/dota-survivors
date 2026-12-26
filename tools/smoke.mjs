import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
const url = process.env.PREVIEW || 'http://127.0.0.1:5197/?qa=1';
const dir = '.artifacts/screens/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
async function test(width, height, hero, offline = false) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900 });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(c.text());
  });
  const click = (a, id) =>
    page
      .locator(`[data-a="${a}"]${id ? '[data-id="' + id + '"]' : ''}:visible`)
      .first()
      .click();
  const snap = async (name) => {
    await page.waitForTimeout(300);
    await page.screenshot({ path: dir + width + '-' + name + '.jpg', quality: 88 });
  };
  try {
    await page.goto(offline ? new URL('../dist/遗迹幸存者.html', import.meta.url).href : url);
    await click('hero', hero);
    await page.waitForSelector('.wall');
    await page.waitForTimeout(220);
    await snap('home');
    console.log(
      'lobby',
      width,
      await page.locator('#lobby').evaluate((el) => [el.clientHeight, el.scrollHeight])
    );
    await click('help');
    await click('page', 'forge');
    await snap('guide');
    await click('close');
    await click('trial');
    await page.waitForSelector('#game:visible');
    await snap('fight');
    if (offline) {
      await click('pause');
      await click('home');
      return;
    }
    await page.keyboard.down('d');
    await page.waitForTimeout(190);
    await page.keyboard.press('Space');
    await page.waitForTimeout(260);
    await page.keyboard.up('d');
    assert(await page.evaluate(() => qa.s.player.dashCd > 0 && qa.s.player.x > 90));
    await page.evaluate(() => {
      qa.s.player.charge = 100;
      qa.s.gold = 200;
    });
    await click('ult');
    await snap('ult');
    await page.keyboard.press('b');
    await page.waitForSelector('.market');
    const ids = await page.locator('.parts button').evaluateAll((arr) => arr.map((b) => b.dataset.id));
    await click('buy', ids[0]);
    await snap('market');
    await click('buy', ids[1]);
    await page.locator('.forge>.primary').click();
    await page.waitForSelector('.evolve');
    await snap('evolution');
    await click('close');
    await page.evaluate(() => (qa.s.xp = qa.s.xpNext));
    await page.waitForSelector('.cards');
    await snap('choose');
    await page.keyboard.press('1');
    await page.evaluate(() => {
      qa.s.level = 5;
      qa.s.xp = qa.s.xpNext;
    });
    await page.waitForSelector('.cards');
    await snap('awaken');
    await page.locator('.cards button').nth(1).click();
    assert(await page.evaluate(() => !!qa.s.talent));
    await page.waitForSelector('#talent i');
    if (width === 390) {
      // A second touch casts while the first still holds the virtual stick.
      const session = await page.context().newCDPSession(page);
      const point = { x: 120, y: 478, id: 1 };
      const p = await page.locator('#ult').boundingBox();
      const send = (type, touchPoints) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints });
      await page.evaluate(() => (qa.s.player.charge = 100));
      await send('touchStart', [point]);
      point.x += 51;
      await send('touchMove', [point]);
      await page.waitForTimeout(100);
      assert(await page.evaluate(() => qa.s.player.vx > 50));
      await send('touchStart', [point, { x: p.x + 10, y: p.y + 14, id: 2 }]);
      // Check before lifting either finger to exercise the cast on contact.
      await page.waitForTimeout(90);
      const charge = await page.evaluate(() => qa.s.player.charge);
      await send('touchEnd', []);
      await session.detach();
      assert(charge < 100, 'multi-touch ultimate');
    }
    await page.evaluate(() => {
      qa.s.tick = 68 * 60 - 2;
      qa.s.time = qa.s.tick / 60;
      qa.s.player.hp = qa.s.player.maxHp;
    });
    await page.waitForFunction(() => qa.s.zones.length > 0);
    await snap('boss');
    await page.evaluate(() => {
      qa.s.enemies.find((e) => e.boss).hp = 0;
    });
    await page.waitForSelector('[data-a="retry"]');
    await snap('end');
    await click('home');
    if (width > 900) {
      await click('start');
      await page.waitForSelector('#game:visible');
      await page.waitForTimeout(220);
      await click('pause');
      await click('home');
      await click('start');
      await page.waitForSelector('[data-a="replace"]');
      await page.locator('#modal [data-a=load]').click();
      await page.waitForSelector('#game:visible');
      assert(await page.evaluate(() => qa.s.time > 0.15 && qa.s.mode === 'normal'));
      await click('pause');
      await click('home');
      await click('trial');
      await page.waitForSelector('#game:visible');
      await click('pause');
      await click('home');
      assert(await page.isVisible('[data-a="load"]'));
      await click('load');
      await page.waitForSelector('#game:visible');
      const tab = await page.context().newPage();
      try {
        await tab.goto(url);
        await tab.locator('[data-a=load]').click();
        await tab.waitForSelector('#game:visible');
        await tab.locator('[data-a=pause]').click();
        const updated = await tab.evaluate(() => localStorage.getItem('relicfall.1.run'));
        await page.evaluate(() => {
          if (!qa.panel) qa.action('pause');
        });
        await click('home');
        await page.waitForSelector('[data-a=discard]');
        await click('discard');
        assert.equal(await page.evaluate(() => localStorage.getItem('relicfall.1.run')), updated);
      } finally {
        await tab.close();
      }
    }
    console.log('passed', width, hero);
  } finally {
    await context.close();
  }
}
try {
  await test(1366, 768, 'ember');
  await test(390, 844, 'storm');
  await test(844, 390, 'frost');
  await test(1280, 800, 'frost', true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
