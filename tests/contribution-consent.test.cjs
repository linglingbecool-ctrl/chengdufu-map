// Run against local release assets. No browser requests leave this test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      if(u.origin !== 'https://preview.test' && !u.pathname.startsWith('/site-assets/')) return route.abort();
      const file = path.resolve(root, '.' + u.pathname.replace(/^\/site-assets\/[^/]+\//, '/'));
      if(route.request().method() !== 'GET' || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto('https://preview.test/index.html');
    await page.locator('#contributeMemoryHeroButton').click();
    await page.locator('#contributionPlace').selectOption('dufucaotang');
    await page.locator('#contributionContent').fill('曾在这里留下记忆。'.repeat(50));
    await page.locator('#memoryNextStep').click();
    await page.evaluate(() => {
      window.recordedWrites = [];
      cloudReady = true;
      cloudDb = {collection:()=>({add:async row=>{
        window.recordedWrites.push([row.consentToPublish,row.rightsConfirmed]);
        throw Error('隔离测试：已记录调用，不写入数据库');
      }})};
    });
    const submit = page.locator('#contributionSubmit');
    const boxes = page.locator('#memoryConsents input');
    assert.equal(await boxes.count(),2);
    const toggle = page.locator('#toggleMemoryConsents');
    const checked = () => boxes.evaluateAll(items=>items.map(item=>item.checked));
    assert.deepEqual(await checked(),[false,false]);
    assert.equal(await toggle.innerText(),'一键勾选两项');
    assert(await toggle.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.height>=44 && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),'The bulk control must be visible and directly tappable on a small screen');
    await toggle.tap();
    assert.deepEqual(await checked(),[true,true]);
    assert.equal(await toggle.innerText(),'取消全选');
    assert.equal(await submit.innerText(),'确认投稿并点亮');
    await boxes.nth(0).tap();
    assert.deepEqual(await checked(),[false,true]);
    assert.equal(await toggle.innerText(),'一键勾选两项');
    assert.match(await submit.innerText(),/还差1项/);
    await toggle.tap();
    assert.deepEqual(await checked(),[true,true]);
    assert.equal(await toggle.innerText(),'取消全选');
    await toggle.tap();
    assert.deepEqual(await checked(),[false,false]);
    assert.equal(await toggle.innerText(),'一键勾选两项');
    assert.equal(await page.evaluate(()=>window.recordedWrites.length),0);
    for(let i=0;i<2;i++) {
      const box=boxes.nth(i);
      assert.equal(await box.isChecked(),false);
      assert.match(await submit.innerText(),new RegExp('还差'+(2-i)+'项'));
      await submit.click();
      assert(await box.evaluate(el=>document.activeElement===el));
      assert(await box.evaluate(el=>{
        const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
      }));
      assert.equal(await page.evaluate(()=>window.recordedWrites.length),0);
      await box.locator('..').locator('strong').click();
      assert(await box.isChecked());
    }
    assert.equal(await submit.innerText(),'确认投稿并点亮');
    assert.equal(await page.evaluate(()=>window.recordedWrites.length),0);
    await submit.click();
    assert.deepEqual(await page.evaluate(()=>window.recordedWrites),[[true,true]]);
    console.log('PASS: bulk and individual consent, undo, small-screen tap targets, visible focus, and one write attempt only after explicit submission.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
