import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const folder = '.artifacts/round-683d';
await mkdir(folder, { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(3500);
  await p.goto(process.env.PREVIEW || 'http://127.0.0.1:5197/');
  const button = (action, id = '') =>
    p
      .locator('[data-a=' + action + ']' + (id ? '[data-id="' + id + '"]' : '') + ':visible')
      .first();
  await button('sound').click();
  await button('hero', 'Hmbr').click();
  await button('mode', '90').click();
  await button('start').click();
  await p.waitForSelector('#game:visible');
  const plan = ['I0MI', 'I0AY', 'I0BE', 'I095', 'I08O'];
  let prev,
    direction = 0,
    levels = 1,
    next = 0;
  for (let frame = 0; frame < 660; frame++) {
    const info = await p.evaluate(() => ({
      panel: document.querySelector('#modal').className,
      gold: +document.querySelector('#gold').textContent,
      clock: document.querySelector('#clock').textContent,
    }));
    if (info.panel === 'result') break;
    if (info.panel === 'level') {
      for (const id of ['A29G', 'A020', 'A0N5', 'A2WQ', 'Aamk']) {
        if (await button('learn', id).count()) {
          await button('learn', id).click();
          levels++;
          break;
        }
      }
      continue;
    }
    if (info.panel === 'pause') {
      await button('back').click();
      continue;
    }
    if (info.gold >= next && plan.length) {
      await p.keyboard.press('b');
      if (await button('buy', plan[0]).isEnabled()) {
        await button('buy', plan.shift()).click();
        next = 0;
      } else next = info.gold + 500;
      if (plan.length && (await button('buy', plan[0]).isEnabled())) next = 0;
      await p.keyboard.press('b');
    }
    if (frame % 6 === 0) {
      if (prev) await p.keyboard.up(prev);
      prev = ['d', 's', 'a', 'w'][direction++ % 4];
      await p.keyboard.down(prev);
    }
    if (frame % 50 === 0) await p.screenshot({ path: folder + '/' + frame + '.jpg', quality: 86 });
    await p.waitForTimeout(220);
  }
  await p.waitForSelector('#modal.result');
  await p.screenshot({ path: folder + '/result.jpg', quality: 88 });
  console.log(
    'Round ended',
    levels,
    await p.locator('#modal header').textContent(),
    await p.locator('#kills').textContent(),
  );
  assert(levels >= 6);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
