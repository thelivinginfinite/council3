// Exercise the standalone page through visible controls, with networking off.
// Build it first with npm run portable. Set BROWSER_CHANNEL=msedge for Edge.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  await page.context().setOffline(true)
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()) })
  page.on('request', request => {
    if (/^https?:/.test(request.url())) errors.push('Network request '+request.url())
  })
  await page.goto(new URL('../Aetherhold.html', import.meta.url).href)
  const click = selector => page.locator(selector).click()
  const key = button => page.keyboard.press(button)
  const check = async (selector, text) => {
    await page.waitForFunction(([sel,expected]) => document.querySelector(sel)?.textContent === expected, [selector,text])
  }
  await page.waitForSelector('#loader',{state:'detached'})
  await check('#heroName','Xenaria III')
  await page.mouse.click(785,413)
  await click('[data-type=frost]')
  await check('#gold','155')
  await page.mouse.click(785,413)
  await click('[data-do=upgrade]')
  await check('#gold','55')
  await page.mouse.click(785,413)
  await click('[data-do=sell]')
  await check('#gold','212')
  await click('#speed')
  await click('#speed')
  await click('#hero1')
  await check('#heroName','Aya Koriki')
  await key('b')
  await click('[data-num="2"]')
  await click('[data-do=equip]')
  await click('#portrait')
  assert.match(await page.textContent('[data-num="2"]'),/0 \/ 1/)
  await click('[data-do=goShop]')
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('restocked'))
  await click('#portrait')
  assert.match(await page.textContent('[data-num="2"]'),/1 \/ 1/)
  await key('Escape')
  await click('#start')
  await check('#phase','In battle')
  await page.waitForFunction(()=>parseFloat(document.querySelector('#wet').textContent)>0)
  await check('#waveNo','02')
  await key('Space')
  await click('[data-do=confirm]')
  await click('[data-do=restart]')
  await check('#waveNo','01')
  await check('#gold','280')
  await page.setViewportSize({width:390,height:844})
  await page.tap('#hero2')
  await check('#heroName','Lyra')
  await page.tap('#portrait')
  await page.waitForSelector('#fullDoll')
  await key('Escape')
  await page.tap('#start')
  await check('#phase','In battle')
  assert.deepEqual(errors,[])
  console.log('Offline smoke test passed. Towers, gear, supplies, wave progression, restart and portrait touch controls work.')
} finally {
  await browser.close()
}
