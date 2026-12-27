import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const folder = '.artifacts/screens/683d';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
async function run(width, height, hero, offline = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700 });
  try {
    const page = await ctx.newPage();
    page.setDefaultTimeout(4400);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 180));
    });
    const click = (a, id = '') =>
      page
        .locator('[data-a="' + a + '"]' + (id ? '[data-id="' + id + '"]' : '') + ':visible')
        .first()
        .click();
    const snap = async (name) => {
      await page.waitForTimeout(120);
      await page.screenshot({ path: folder + '/' + width + '-' + name + '.jpg', quality: 88 });
    };
    await page.goto(
      offline
        ? new URL('../dist/DotA幸存者.html', import.meta.url).href
        : process.env.PREVIEW || 'http://127.0.0.1:5197/',
    );
    await page.waitForSelector('.portraits');
    await snap('lobby');
    await click('sound');
    await click('hero', hero);
    assert.equal(await page.locator('.abilities button').count(), 4);
    await click('guide');
    await click('tab', 'skills');
    await snap('guide');
    await click('back');
    await click('start');
    await page.waitForSelector('#game:visible');
    await page.keyboard.down('d');
    await page.waitForTimeout(400);
    await page.keyboard.up('d');
    await snap('combat');
    await click('auto');
    await click('auto');
    if (width === 390) {
      const box = await page.locator('#game').boundingBox();
      await page.mouse.move(box.width / 2, box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.width / 2 + 35, box.height / 2);
      assert(await page.locator('#joystick').isVisible());
      await page.mouse.up();
    }
    await click('shop');
    await snap('shop');
    await click('buy', 'I047');
    await click('offer', 'I047');
    await click('back');
    assert.equal(
      await page
        .locator('.market .ware')
        .evaluateAll((bs) => bs.every((b) => b.scrollHeight <= b.clientHeight + 1)),
      true,
    );
    await click('back');
    await click('pause');
    await snap('pause');
    await click('home');
    await click('start');
    await page.waitForSelector('#modal.confirm');
    await click('back');
    await page.reload();
    await click('resume');
    await page.waitForSelector('#game:visible');
    assert.equal(await page.locator('#hud .bag img').count(), 1);
    await click('pause');
    await click('home');
    await click('mode', '90');
    await click('start');
    await page.waitForSelector('[data-a=learn]');
    await snap('upgrade');
    await click('learn');
    await click('pause');
    await click('home');
    assert.equal(await page.locator('[data-a=resume]').count(), 1);
    assert.equal(
      await page.evaluate(() => document.querySelector('#lobby').scrollWidth <= innerWidth),
      true,
    );
    console.log(width, hero, offline ? 'offline' : 'dev', 'passed');
  } finally {
    await ctx.close();
  }
}
try {
  await run(1440, 900, 'Nbbc');
  await run(390, 844, 'Hmbr');
  await run(1280, 720, 'Nbrn', true);
  await run(844, 390, 'Opgh');
  await run(360, 740, 'U00F', true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
