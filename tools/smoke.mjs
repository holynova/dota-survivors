import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const url=process.env.PREVIEW||'http://127.0.0.1:5197/?qa=1'
const dir='.artifacts/screens/'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function test(width,height,hero,offline=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true})
  page.setDefaultTimeout(3500)
  page.on('pageerror',e=>{errors.push(e.message); console.error(e.message)})
  page.on('console',c=>{if(c.type()==='error')errors.push(c.text())})
  const click=(a,id)=>page.locator(`[data-a="${a}"]${id?'[data-id="'+id+'"]':''}:visible`).first().click()
  const snap=async name=>{
    await page.waitForTimeout(300)
    await page.screenshot({path:dir+width+'-'+name+'.jpg',quality:88})
  }
  try{
    await page.goto(offline?new URL('../dist/遗迹幸存者.html',import.meta.url).href:url)
    await click('hero',hero)
    await page.waitForSelector('.wall')
    await page.waitForTimeout(220)
    await snap('home')
    console.log('lobby',width,await page.locator('#lobby').evaluate(el=>[el.clientHeight,el.scrollHeight]))
    await click('help');await click('page','forge');await snap('guide')
    await click('close')
    await click('trial')
    await page.waitForSelector('#game:visible')
    await snap('fight')
    if(offline){await click('pause');await click('home');return}
    await page.keyboard.down('d');await page.waitForTimeout(190)
    await page.keyboard.press('Space');await page.waitForTimeout(260)
    await page.keyboard.up('d')
    assert(await page.evaluate(()=>qa.s.player.dashCd>0 && qa.s.player.x>90))
    await page.evaluate(()=>{qa.s.player.charge=100;qa.s.gold=200})
    await click('ult')
    await snap('ult')
    await page.keyboard.press('b')
    await page.waitForSelector('.market')
    const ids=await page.locator('.parts button').evaluateAll(arr=>arr.map(b=>b.dataset.id))
    await click('buy',ids[0]);await snap('market')
    await click('buy',ids[1]);await page.locator('.forge>.primary').click()
    await page.waitForSelector('.evolve');await snap('evolution')
    await click('close')
    await page.evaluate(()=>qa.s.xp=qa.s.xpNext)
    await page.waitForSelector('.cards');await snap('choose')
    await page.keyboard.press('1')
    await page.evaluate(()=>{qa.s.tick=68*60-2;qa.s.time=qa.s.tick/60;qa.s.player.hp=qa.s.player.maxHp})
    await page.waitForFunction(()=>qa.s.zones.length>0)
    await snap('boss')
    await page.evaluate(()=>{qa.s.enemies.find(e=>e.boss).hp=0})
    await page.waitForSelector('[data-a="retry"]');await snap('end')
    await click('home')
    if(width>800){
      await click('start');await page.waitForSelector('#game:visible')
      await page.waitForTimeout(220);await click('pause');await click('home')
      await click('start');await page.waitForSelector('[data-a="replace"]')
      await page.locator('#modal [data-a=load]').click();await page.waitForSelector('#game:visible')
      assert(await page.evaluate(()=>qa.s.time>.15&&qa.s.mode==='normal'))
      await click('pause');await click('home');await click('trial')
      await page.waitForSelector('#game:visible')
      await click('pause');await click('home')
      assert(await page.isVisible('[data-a="load"]'))
    }
    console.log('passed',width,hero)
  }finally{await page.close()}
}
try{
  await test(1366,768,'ember')
  await test(390,844,'storm')
  await test(844,390,'frost')
  await test(1280,800,'frost',true)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
