// Gate authentication, public metadata and photo URLs separately. No live requests.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5500);
  await page.route('**/*',r=>{
    const name=new URL(r.request().url()).pathname.split('/').pop();
    return ['index.html','home.bundle.js','home.bundle.css','points.json','jiuyanqiao-current.jpg'].includes(name)
      ? r.fulfill({path:name,headers:{'access-control-allow-origin':'*'}}) : r.abort();
  });
  await page.addInitScript(()=>{
    const auth=new Promise(r=>window.connect=r), feed=new Promise(r=>window.releaseFeed=r), photos=new Promise(r=>window.releasePhotos=r);
    window.calls={auth:0,mine:0,feed:0,files:[]};
    window.cloudbase={init:()=>({
      auth:{signInAnonymously:async()=>({}),getSession:async()=>{calls.auth++;if(await auth && calls.auth===1)throw Error('offline');return {data:{session:{}}}}},
      database:()=>({}),
      callFunction:async({name})=>{
        if(name==='getMyContributions'){
          calls.mine++;
          return {result:{ok:true,items:[],summary:{},receivedCounts:{},badges:{}}};
        }
        if(name!=='getPublicMemories')return {result:{ok:true,comments:[]}};
        calls.feed++;await feed;
        return {result:{ok:true,memories:Array.from({length:80},(_,i)=>({
          id:'post'+i,pointId:'jiuyanqiao',status:'approved',likeCount:100-i,likedByMe:i===0,
          originalContent:'城市记忆'+i,imageFileIds:['cover'+i,'extra'+i],imageCount:2
        }))}};
      },
      getTempFileURL:async({fileList})=>{
        calls.files.push(...fileList);await photos;
        return {fileList:fileList.map(fileID=>({fileID,tempFileURL:'https://6368-chengdufu-map-d4g459au02132689e-1459591635.tcb.qcloud.la/jiuyanqiao-current.jpg?id='+fileID}))};
      }
    })};
  });
  const start=hash=>page.goto('https://preview.test/index.html'+hash,{waitUntil:'domcontentloaded'});
  const tab=name=>page.locator('[data-desk='+name+']').click();
  await start('#mine');
  await page.locator('.my-memory-loading').waitFor();
  await tab('public');
  await page.getByText('正在读取公众记忆…',{exact:true}).waitFor();
  await tab('mine');
  await page.evaluate(()=>connect(false));
  await page.locator('[data-my-filter=all]').waitFor();
  const likes=page.locator('[data-my-filter=liked]');
  assert.equal(await likes.locator('strong').innerText(),'—');
  assert.deepEqual(await page.evaluate(()=>calls),{auth:1,mine:1,feed:1,files:[]});
  await page.evaluate(()=>releaseFeed());
  await page.waitForFunction(()=>document.querySelector('[data-my-filter=liked] strong').innerText==='1');
  assert.equal(await page.evaluate(()=>calls.files.length),0);
  await tab('public');
  await page.locator('.album-card').first().waitFor();
  assert.equal(await page.locator('.album-card').count(),80);
  await page.evaluate(()=>releasePhotos());
  await page.locator('.album-card img').nth(5).evaluate(img=>img.decode());
  const files=await page.evaluate(()=>calls.files);
  assert(files.length<20 && files.every(id=>id.startsWith('cover')),files);
  await page.locator('.album-card').last().scrollIntoViewIfNeeded();
  await page.locator('.album-card').last().locator('img').evaluate(img=>img.decode());
  await tab('mine');await likes.click();
  await page.locator('[data-my-image]').nth(1).click();
  await page.locator('#myPhotoDialog[open]').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.files.filter(f=>f.startsWith('extra'))),['extra0']);
  await start('?retry#public');await page.locator('#rightPane [role=status]').waitFor();
  await page.evaluate(()=>connect(true));
  await page.locator('[data-reload]').click();
  await page.evaluate(()=>releaseFeed());
  await page.locator('.album-card').first().waitFor();
  assert.equal(await page.evaluate(()=>calls.auth),2);
  // Hold the main stylesheet while the inline cover paints.
  let releaseStyle;
  const style=new Promise(r=>releaseStyle=r);
  await page.route('**/home.bundle.css*',async r=>{await style;await r.fallback()});
  const navigation=start('');
  await page.waitForURL('https://preview.test/index.html',{waitUntil:'commit'});
  try {
    await page.waitForFunction(()=>document.body?.classList.contains('desk-opening')&&performance.getEntriesByName('first-contentful-paint').length>0,null,{timeout:2200});
    assert.equal(await page.locator('#top h1 svg').first().evaluate(el=>getComputedStyle(el).fill),'rgb(255, 243, 214)');
  } finally { releaseStyle();await navigation }
  const previews=[];
  page.on('request',r=>{if(r.url().includes('imageMogr2/thumbnail/'))previews.push(r.url())});
  await page.evaluate(()=>{connect(false);releaseFeed()});
  await page.waitForFunction(()=>calls.files.length>=6);
  assert.deepEqual(await page.evaluate(()=>calls.files),Array.from({length:6},(_,i)=>'cover'+i));
  await page.evaluate(()=>releasePhotos());
  await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('imageMogr2/thumbnail/')).length>=6);
  assert.equal(previews.length,6);
  assert(previews.every(url=>url.includes('thumbnail/320x/')));
  await tab('public');
  await page.locator('.album-card img').nth(5).evaluate(img=>img.decode());
  assert.equal(previews.filter(url=>/id=cover[0-5]&/.test(url)).length,6);
  assert.equal(await page.evaluate(()=>calls.files.filter(id=>/^cover[0-5]$/.test(id)).length),6);
  await start('?early');
  await page.evaluate(()=>{connect(false);releaseFeed()});
  await page.waitForFunction(()=>calls.files.length===6);
  await tab('public');
  await page.locator('.album-card').first().waitFor();
  await page.evaluate(()=>releasePhotos());
  await page.locator('.album-card img').nth(5).evaluate(img=>img.decode());
  assert.equal(await page.evaluate(()=>calls.files.filter(id=>/^cover[0-5]$/.test(id)).length),6);
  await start('?save');
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'connection',{value:{saveData:true}});
    connect(false);releaseFeed();
  });
  await page.waitForFunction(()=>publicMemoriesLoaded&&window.tuhuiDesk);
  assert.deepEqual(await page.evaluate(()=>calls.files),[]);
  assert.deepEqual(errors,[]);
  console.log('PASS: early paint, six thumbnails, shared in-flight requests, data saver, cold tabs, lazy loading, failed login retry');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
