// Exercise the real homepage on a phone viewport, with all remote services replaced locally.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://preview.test' && !url.pathname.startsWith('/site-assets/')) return route.abort();
      const file = path.resolve(root, '.' + url.pathname.replace(/^\/site-assets\/[^/]+\//, '/'));
      if (route.request().method() !== 'GET' || !file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) return route.abort();
      return route.fulfill({path:file, headers:{'access-control-allow-origin':'*'}});
    });
    await page.addInitScript(() => {
      window.testOtpCalls = 0;
      window.testSaved = 0;
      window.testUser = {id:'fixture'};
      window.cloudbase = {init:() => ({
        auth:{
          signInAnonymously:async () => ({data:{}}),
          getSession:async () => ({data:{session:{user:window.testUser}}}),
          getUser:async () => ({data:{user:window.testUser}}),
          signInWithOtp:async () => { window.testOtpCalls++; return {error:{category:'PROVIDER_NOT_ENABLED',message:'邮件验证码未开启'}}; }
        },
        database:() => ({collection:() => ({add:async () => { window.testSaved++; return {_id:'fixture'}; }})}),
        callFunction:async () => ({result:{ok:true,items:[],summary:{}}})
      })};
    });
    page.setDefaultTimeout(5500);
    await page.goto('https://preview.test/index.html');
    await page.waitForFunction(() => typeof cloudReady !== 'undefined' && cloudReady);
    await page.evaluate(() => { window.TUHUI_CONFIG = {...window.TUHUI_CONFIG,smsLoginAvailable:false,emailLoginAvailable:false}; });
    await page.locator('[data-desk="mine"]').click();
    const account = page.locator('#myMemoryPanel [data-account-note]');
    await account.waitFor();
    assert.equal(await account.innerText(), '请用投稿时的设备和浏览器查看。');
    assert.equal(await account.getByRole('button').count(), 0);
    await page.locator('[data-desk="write"]').click();
    await page.evaluate(() => openContributionModal(null));
    await page.locator('#contributionPlace').selectOption('dufucaotang');
    await page.locator('#contributionContent').fill('这是隔离环境的投稿检查。');
    await page.locator('#memoryNextStep').click();
    for (const box of await page.locator('#memoryConsents input').all()) await box.check();
    await page.locator('#contributionSubmit').click();
    const done = page.locator('#memorySubmissionSuccess');
    await done.locator('[data-memory-finish]').waitFor();
    assert.equal(await done.locator('h3').innerText(), '投稿已保存，可在『我的记忆』查看。');
    assert.equal(await done.locator(':scope > p').innerText(), '审核通过后将公开。');
    assert.doesNotMatch(await done.innerText(), /短信|设备|浏览器|验证码/);
    assert.equal(await page.evaluate(() => window.testSaved), 1);
    await page.evaluate(() => {
      window.testUser = {id:'fixture',phone:'13800000000'};
      window.dispatchEvent(new CustomEvent('tuhui:cloud-ready',{detail:{ready:true}}));
    });
    await done.locator('[data-account-open]').click();
    const dialog = page.locator('.memory-account-dialog');
    await dialog.getByText('当前账号：138****0000').waitFor();
    assert(await dialog.locator('[data-account-signout]').isVisible());
    assert.equal(await dialog.locator('[data-account-form]').isVisible(), false);
    assert.equal(await page.evaluate(() => window.testOtpCalls), 0);

    await dialog.locator('[data-account-close]').click();
    await page.evaluate(() => {
      window.TUHUI_CONFIG = {...window.TUHUI_CONFIG,smsLoginAvailable:false,emailLoginAvailable:true};
      window.testUser = {id:'fixture'};
      window.dispatchEvent(new CustomEvent('tuhui:cloud-ready',{detail:{ready:true}}));
    });
    await done.getByText('绑定／登录').click();
    await dialog.locator('[name=email]').fill('fixture@example.com');
    await dialog.locator('[data-account-send]').click();
    await dialog.getByText(/网站的邮件登录服务尚未开通/).waitFor();
    assert.equal(await page.evaluate(() => window.testOtpCalls), 1);
    console.log('PASS: paused SMS, anonymous submission, existing account management and sender error feedback.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
