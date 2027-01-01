// Serve public/ on localhost:8123, then run with Node and Playwright installed.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://localhost:8123/';
const shots = process.env.SHOTS;

async function visit(browser, locale, width, height) {
  const page = await browser.newPage({locale, viewport:{width,height}, reducedMotion:'reduce'});
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  const snap = name=>shots && page.screenshot({path:shots+'/'+locale+width+'-book-'+name+'.png'});
  const book = page.locator('#archive-panel[open]');
  const check = async label=>{
    const over = await page.evaluate(()=>[...document.querySelectorAll(
      '#archive-panel[open],.archive-body,.file-top,.record,.entry,.years button,.archive-launch a,#edition,.map-choices,.gallery,.viewer-bar,.viewer-note,#card'
    )].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1)
      .map(e=>[e.id || e.className, e.scrollWidth,e.clientWidth]));
    assert.deepEqual(over,[],label);
    assert.deepEqual(errors,[],label);
  };
  await page.goto(base);
  await page.waitForSelector('.archive-link');
  await page.evaluate(async()=>{ await navigator.serviceWorker.ready; await document.fonts.ready; });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.waitForFunction(async()=> (await (await caches.open('tiles-1')).keys()).length===104,null,{timeout:100000});
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('#card .archive-link');
  await check('Offline start');
  await snap('home');
  await page.click('#card .archive-link');
  await book.locator('.entry').first().waitFor();
  assert.equal(await book.locator('.entry').count(),69);
  await check('Timeline');
  await snap('list');
  await book.locator('[data-year="1941"]').click();
  assert.equal(await book.locator('.entry').count(),23);
  await book.locator('#topic').selectOption('front');
  await book.locator('#evidence').selectOption('inference');
  await book.locator('#query').fill('254');
  await book.locator('a[href="#archive/west-bridge"]').click();
  await book.locator('.record img').evaluate(i=>i.decode());
  await check('Diary');
  assert.match(await book.locator('.record').innerText(),/14:30/);
  await book.locator('[data-switch]').click();
  assert.equal(await page.getAttribute('html','lang'),locale==='en'?'ru':'en');
  assert.equal(await book.locator('.record a[href="#toolse-crossing"]').count(),1);
  await book.locator('[data-switch]').click();
  await book.locator('[data-picture=diary]').click();
  await page.locator('#exhibit[open] [data-zoom]').click();
  assert.ok(await page.locator('.viewer-pane').evaluate(el=>el.scrollWidth>el.clientWidth));
  await page.locator('#exhibit [data-next]').click();
  await page.locator('#exhibit .viewer-pane img').evaluate(i=>i.decode());
  await check('Viewer');
  await snap('viewer');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#exhibit[open]',{state:'hidden'});
  await book.locator('.a-back').click();
  assert.equal(await book.locator('#query').inputValue(),'254');
  assert.equal(await book.locator('#topic').inputValue(),'front');
  assert.equal(await book.locator('#evidence').inputValue(),'inference');
  await book.locator('.summary a').click();
  await book.locator('[data-year="0"]').click();
  assert.equal(await book.locator('.entry').count(),9);
  await book.locator('a[href="#archive/pits"]').click();
  await book.locator('a[href="#ojakyla-camp"]').click();
  await book.waitFor({state:'hidden'});
  await page.locator('#card .to-records[href="#records/ojakyla-camp"]').click();
  await book.locator('.place-filter').waitFor();
  assert.equal(await book.locator('.entry').count(),14);
  await book.locator('#query').fill('"><b>untrusted</b>');
  assert.equal(await book.locator('.entry').count(),0);
  await page.reload();
  await book.locator('.empty').waitFor();
  assert.equal(await book.locator('#query').inputValue(),'"><b>untrusted</b>');
  await book.locator('.file-top a[href="#photos"]').click();
  assert.equal(await book.locator('[data-picture]').count(),22);
  await book.locator('[data-picture=manor]').click();
  assert.equal(await page.locator('#exhibit .viewer-note a[href*="creativecommons"]').count(),1);
  await page.locator('#exhibit [data-close]').click();
  await book.locator('a[href="#photos/1944"]').click();
  await book.locator('.october').waitFor();
  assert.equal(await book.locator('.october a[href*="meediateek.ee"]').count(),20);
  await snap('october');
  await check('October survey');
  await book.locator('.file-top a[href="#maps"]').click();
  await book.locator('.map-choices a[href="#map-1944"]').click();
  await page.waitForSelector('#edition:not([hidden])');
  await page.waitForFunction(()=>document.querySelector('#edition [role=status]')?.textContent.includes('149'));
  await page.waitForFunction(()=>window.T?.map.lay && window.T?.roads);
  await check('1944 map');
  await snap('1944');
  const capture = async()=>page.evaluate(()=>{
    const canvas = document.querySelector('#map canvas');
    const g = document.createElement('canvas').getContext('2d');
    g.drawImage(canvas,0,0,300,150);
    return g.canvas.toDataURL();
  });
  const first = await capture();
  await page.locator('#edition input').fill('0');
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const faded = await capture();
  assert.ok(first!==faded,'The opacity control should expose the present map');
  await page.locator('#edition input').fill('100');
  await page.click('[data-edition="1942"]');
  await page.waitForFunction(()=>document.querySelector('#edition [role=status]')?.textContent.includes('23'));
  assert.ok(first!==await capture(),'The sheet must change with the year');
  await page.click('[data-edition=pins]');
  await page.waitForSelector('#pins button:visible');
  await page.click('[data-edition=maps]');
  await book.locator('a[href="#map-1944/ojakyla-camp"]').click();
  await page.waitForFunction(()=>document.querySelector('#edition [role=status]')?.textContent.includes('149'));
  await page.waitForSelector('#pins .sel[data-go="ojakyla-camp"]');
  await snap('woods');
  await page.click('[data-edition=exit]');
  await page.waitForSelector('#card .to-records[href="#records/ojakyla-camp"]');
  await page.goto(base+'#workers-house');
  await page.click('#card [data-act=story]');
  await page.click('#page [data-picture=house]');
  await page.waitForSelector('#exhibit[open]');
  await page.click('#exhibit [data-close]');
  assert.equal(await page.locator('#page .then-here a').count(),2);
  await page.click('#page .to-records');
  await book.locator('.place-filter').waitFor();
  await book.locator('[data-dismiss]').click();
  assert.ok(page.url().endsWith('#workers-house'));
  await check('Back on the map');
  await snap('stop');
  if (width<500) {
    // Open every record from its public hash. A missing citation, broken
    // related-record link or language mismatch would otherwise go unnoticed.
    const failures = await page.evaluate(async()=>{
      const {EVENTS} = await import('./js/chronicle.js');
      const {SOURCES} = await import('./js/war-sources.js');
      const lang = document.documentElement.lang;
      const failed = [];
      for (const e of EVENTS) {
        const rendered = new Promise(resolve=>window.addEventListener('hashchange',resolve,{once:true}));
        location.hash = 'archive/'+e.id;
        await rendered;
        const item = document.querySelector('#archive-panel[open] .record');
        const sources = [...item.querySelectorAll('.references a')].map(a=>a.getAttribute('href'));
        const places = [...item.querySelectorAll('.map-place')].map(a=>a.hash.slice(1));
        if (item.querySelector('h2').textContent!==e[lang].title ||
            item.querySelector('.lead').textContent!==e[lang].lead ||
            item.scrollWidth>item.clientWidth+1 ||
            JSON.stringify(sources)!==JSON.stringify(e.sources.map(k=>SOURCES[k][2])) ||
            JSON.stringify(places)!==JSON.stringify(e.places) ||
            /undefined|\[object Object\]/.test(item.innerText)) failed.push(e.id);
      }
      return failed;
    });
    assert.deepEqual(failures,[]);
    await check('All records');
  }
  await page.close();
  console.log('Verified archive offline',locale,width);
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try { for (const [locale,width,height] of [['en',390,780],['ru',320,600],['en',1200,820]]) await visit(browser,locale,width,height); }
  finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
