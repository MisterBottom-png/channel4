// Run against public/ on localhost:8123 with Playwright.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://localhost:8123/';
const shots = process.env.SHOTS;

async function check(browser, lang, width) {
  const page = await browser.newPage({locale: lang, viewport: {width, height: width < 360 ? 650 : 800}});
  const snap = tag => shots && page.screenshot({path: shots + '/' + lang + width + '-' + tag + '.png'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    localStorage.setItem('kunda-hunt', JSON.stringify({found: {'ojakyla-camp': 1672744000000}}));
  });
  await page.goto(base);
  await page.evaluate(async () => {await navigator.serviceWorker.ready; await document.fonts.ready;});
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForFunction(async () => (await (await caches.open('tiles-1')).keys()).length === 104, null, {timeout: 60000});
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('#per');
  assert.equal(await page.innerText('#count'), '1/22');
  await page.click('#per [data-p="4"]');
  assert.equal(await page.locator('#strip .stop').count(), 2);
  assert.equal(await page.locator('#strip .got').count(), 1);
  await page.waitForTimeout(750);
  await snap('filter');
  const fit = () => page.evaluate(() => [...document.querySelectorAll('#per button,.plate-bar button,.plate-mark,#sheet,#card .side button')].filter(e => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + (e.classList.contains("plate-mark") ? 4 : 1)).map(e => e.textContent.slice(0,40)));
  assert.deepEqual(await fit(), []);
  for (const [id, area, first, next, n, more] of [['ojakyla-camp','north','N1','L9',9,9],['ojakyla-south','south','G','T51',7,4]]) {
    await page.click('#strip [data-go="' + id + '"]');
    await page.waitForSelector('[data-act=story]');
    await page.waitForTimeout(500);
    await snap(area+'-stop');
    assert.deepEqual(await fit(), []);
    await page.click('[data-act=story]');
    await page.waitForSelector('.plate[data-area=' + area + ']');
    assert.equal(await page.locator('[data-mark]').count(),n);
    assert.deepEqual(await fit(), []);
    const img = page.locator('.plate img');
    await img.evaluate(i => i.decode());
    await snap(area);
    const bounds = await page.evaluate(() => {
      const area = document.querySelector('.plate-image').getBoundingClientRect();
      return [...document.querySelectorAll('.plate-mark')].every(e => {
        const r = e.getBoundingClientRect();
        return r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom;
      });
    });
    assert.ok(bounds, 'all labels must stay visible');
    await page.click('[data-mark="' + first + '"]');
    assert.match(await page.innerText('.plate-read'), /2021/);
    assert.match(await page.innerText('.plate-read'), new RegExp(first));
    if (first === 'G') assert.match(await page.innerText('.plate-read'), /Private|Частная/);
    const coords = await page.locator('#page > a.map').getAttribute('href');
    assert.equal(new URL(coords).searchParams.get('query'),id === 'ojakyla-camp' ? '59.49900,26.48019' : '59.494383,26.487696');
    for (const [i,year] of [2019,2014,2025,2021].entries()) {
      await page.click('[data-layer="' + (i+1)%4 + '"]');
      await img.evaluate(i => i.decode());
      assert.ok((await img.getAttribute('src')).endsWith(year+'.webp'));
    }
    await page.click('[data-labels="1"]');
    assert.equal(await page.locator('[data-mark]').count(),more);
    assert.deepEqual(await fit(), []);
    await page.click('[data-mark="' + next + '"]');
    await snap(area+'-other');
    assert.match(await page.innerText('.plate-read'), new RegExp(next));
    await page.click('[data-labels="2"]');
    assert.equal(await page.locator('[data-mark]').count(),0);
    await page.click('#sheet .shut');
    await page.click('[data-act=walk]');
    await page.click('[data-act=town]');
    await page.waitForSelector('[data-act=sim]');
    if (await page.evaluate(() => !!window.T)) {
      const r = await page.evaluate(() => ({gap:T.plan.after,fence:T.plan.fenced,yard:T.plan.yard}));
      assert.ok(!r.fence && r.gap < 3 && r.yard < 1, JSON.stringify(r));
    }
    await page.click('[data-act=sim]');
    await page.waitForFunction(() => !!document.getElementById('year')?.textContent);
    assert.equal(await page.innerText('#year'), lang==='ru'?'Без даты':'Undated');
    await page.click('[data-act=end]');
    await page.click('#card [data-act=list]');
    await page.waitForSelector('#strip');
    assert.equal(await page.locator('#strip .stop').count(),2);
  }
  await page.click('#per [data-p="1"]');
  assert.equal(await page.locator('#strip [data-go^=ojakyla]').count(), 0);
  await page.click('#per [data-p="0"]');
  assert.equal(await page.locator('#strip .stop').count(),22);
  assert.deepEqual(errors, []);
  await page.context().close();
  console.log('Verified offline', lang, width);
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try { for (const [lang, width] of [['en',390],['ru',320],['en',1200]]) await check(browser,lang,width); }
  finally {await browser.close();}
})().catch(err => {console.error(err); process.exitCode = 1;});
