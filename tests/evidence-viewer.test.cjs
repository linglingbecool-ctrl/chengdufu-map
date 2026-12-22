// Read-only test. Both the page and its asset mirror are served from this checkout.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
async function check(browser,width){
  const p=await browser.newPage({viewport:{width,height:840},isMobile:width<600,hasTouch:width<600});
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='https://preview.test'&&!u.pathname.startsWith('/site-assets/'))return route.abort();
    const file=path.resolve(root,'.'+u.pathname.replace(/^\/site-assets\/[^/]+\//,'/'));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort();
    return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
  });
  const click=q=>p.locator(q).first().click();
  try{
    await p.goto('https://preview.test/index.html');
    await click('[data-point-key=jiuyanqiao]');
    await click('[data-expand-guide]');
    await click('#guideText [data-sources]');
    for(const [name,title] of [['查看原页','文献原页'],['查看引用式证据卡','引用式证据卡'],['查看记录','记录']]){
      const trigger=p.locator('#join [data-open-evidence]').filter({hasText:name}).first();
      await trigger.click();
      const close=p.locator('#evidenceViewer .evidence-viewer__head button');
      assert.equal(await p.locator('#evidenceViewerTitle').innerText(),title);
      // A drawer covered by the source list can still pass isVisible().
      await close.click({trial:true});
      if(title==='文献原页')await p.locator('#evidenceViewerContent img').first().evaluate(i=>i.decode());
      if(title==='引用式证据卡')await p.keyboard.press('Escape');else await close.click();
      await p.locator('#evidenceViewer').waitFor({state:'hidden'});
      assert(await p.locator('#join').isVisible());
      assert(await trigger.evaluate(el=>document.activeElement===el));
    }
    await p.keyboard.press('Escape');
    await p.locator('#join').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'evidence from sources, scans, close, Escape and focus');
  }finally{await p.close()}
}
(async()=>{const b=await chromium.launch({headless:true,channel:'chrome'});try{for(const w of [390,1440])await check(b,w)}finally{await b.close()}})();
