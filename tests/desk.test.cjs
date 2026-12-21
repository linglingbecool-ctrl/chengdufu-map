// Release smoke test: serve both origins from the checkout. No requests reach a live service.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
async function check(b,width,height){
 const p=await b.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,380))});
 p.setDefaultTimeout(4500);
 await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!=='https://preview.test'&&!u.pathname.startsWith('/site-assets/'))return route.abort();
   const file=path.resolve(root,'.'+u.pathname.replace(/^\/site-assets\/[^/]+\//,'/'));
   if(route.request().method()!=='GET'||!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort();
   return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
 });
 await p.addInitScript(()=>{
  window.testSaved=[];window.me={id:'guest'};window.liked=false;
  const post={pointId:'jiuyanqiao',pointName:'九眼桥',id:'post1',status:'approved',imageFileIds:['p1'],imageCount:1,originalContent:'那年夏天，我和奶奶在九眼桥合影。她手里拿着蒲扇，一抬头看见我爸举起了相机。'};
  window.cloudbase={init:()=>({
   auth:{getSession:async()=>({data:{session:{user:me}}}),getUser:async()=>({data:{user:me}}),signInAnonymously:async()=>({data:{}}),
    signInWithOtp:async({email})=>({data:{verifyOtp:async()=>{window.me={id:'account',email};return {data:{user:me}}}}})},
   database:()=>({collection:()=>({add:async data=>{testSaved.push(data);return {_id:'test'}}})}),
   uploadFile:async({cloudPath})=>({fileID:'cloud://fixture/'+cloudPath}),
   getTempFileURL:async({fileList})=>({fileList:fileList.map(f=>({fileID:typeof f==='string'?f:f.fileID,tempFileURL:'https://preview.test/jiuyanqiao-current.jpg',code:'SUCCESS'}))}),
   callFunction:async({name,data})=>({result:name==='getPublicMemories'?{ok:true,memories:[{...post,likedByMe:liked,likeCount:12+Number(liked)},{...post,id:'post2',pointId:'huaxiba',imageFileIds:[],imageCount:0}]}:
     name==='getMyContributions'&&data.view==='readApprovals'?{ok:!window.failRead&&data.ids.length===1&&data.ids[0]==='post1'&&(localStorage.setItem('read','yes'),true)}:
     name==='getMyContributions'?{ok:true,unreadApprovals:localStorage.getItem('published')&&!localStorage.getItem('read')?['post1']:[],items:[post],summary:{approved:1,total:1,litPoints:1},receivedCounts:{post1:1},unreadReceived:localStorage.getItem("noComments")?{}:{post1:1},sentCount:0,unreadReplies:0,badges:{imageRecorder:true}}:
     name==='setMemoryLike'?{ok:true,likedByMe:(window.liked=data.liked),likeCount:12+Number(data.liked)}:{ok:true,comments:[],items:[]}})
  })};
 });
 const at=s=>p.locator(s).first(),hit=s=>at(s).click();
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,k+width+'.jpg'),quality:85})};
 const fit=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#desk,.sky,.desk-grid,#rightPane,#stops,#deskAsk,#myMemoryPanel .my-memory-panel__dialog')].filter(x=>x.offsetWidth&&x.scrollWidth>x.clientWidth+2).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth])),[]);
 try{
  await p.goto('https://preview.test/index.html');
  await p.waitForFunction(()=>!!window.tuhuiDesk&&window.tuhuiCloudApp&&document.querySelector('#memoryText'));
  await at('[data-desk="mine"][data-unread]').waitFor();
  await shot('write');await fit();
  await hit('.desk-line .wordmark img');
  await at('#projectDrawer.is-open #projectDrawerTitle').waitFor();
  await hit('#projectDrawer .project-drawer__head [data-close-project]');
  await at('#projectDrawer').waitFor({state:'hidden'});
  assert(await at('.wordmark').evaluate(e=>document.activeElement===e));
  await at('.wordmark').press('Enter');
  await at('#projectDrawer.is-open #projectDrawerTitle').waitFor();
  await p.keyboard.press('Escape');await at('#projectDrawer').waitFor({state:'hidden'});
  assert.equal(await p.locator('[data-point-key]').count(),29);
  assert.equal(await p.locator('.desk-tabs button').count(),4);
  for(const [key,caption] of [['mancheng','满城（今宽窄巷子、人民公园一带）'],['wukuaishi','五块石（古图地标）']]){
    const row='[data-point-key="'+key+'"]';
    await hit(row);
    assert.equal(await at(row).innerText(),caption.split('（')[0]);
    assert.equal(await at('.place-scene span').textContent(),caption);
  }
  await hit('[data-point-key="sichuandaxue"]');await hit('[data-expand-guide]');
  assert.doesNotMatch(await at('#guideText').innerText(),/欢迎/);
  await hit('[data-expand-guide]');await hit('[data-pick-map]');
  await at('#mapPicker .map-marker').waitFor();await at('#mapPicker .map-image').evaluate(img=>img.decode());
  assert((await at('#mapPicker .pick-scroll').boundingBox()).height>200);
  await shot('map');
  await hit('#mapPicker [data-point-id="jiuyanqiao"]');
  await at('#memoryText').fill('那年夏天和奶奶到九眼桥合影。');
  await hit('[data-style-picker]');assert.equal(await p.locator('#join [data-writing-style]').count(),9);
  await hit('#join [data-writing-style="childvoice"]');await hit('#deskuseRewriteDraft');
  const imgs=['jiuyanqiao-current.jpg','jiuyanqiao-old.png','wuhouci-old.png','qingyanggong-old.png','mancheng-old.png'].map(f=>path.join(root,f));
  const fileEvent=p.waitForEvent('filechooser');
  await hit('#slots [data-slot="0"]');
  const chooser=await fileEvent;assert(chooser.isMultiple());await chooser.setFiles(imgs,{timeout:20000});
  await at('[data-erase="4"]').waitFor({timeout:20000});await hit('[data-both]');
  await hit('.preview-here');await at('#contributionSubmit').waitFor();
  assert.equal(await p.locator('#memoryFinalPreview img').count(),5);
  assert(await at('#rightsConfirmed').isChecked());assert(await at('#consentToPublish').isChecked());
  await hit('#contributionSubmit');await at('#memorySubmissionSuccess').waitFor({timeout:22000});
  const submitted=await p.evaluate(()=>window.testSaved.map(x=>[x.status,x.imageFileIds.length,x.writingStyleId,x.pointId,x.collaborativeDraftAccepted]));
  assert.deepEqual(submitted,[['pending',5,'childvoice','jiuyanqiao',true]]);
  await hit('#contributionModal .contribution-modal__close');
  await hit('[data-desk="public"]');await at('.album-card').waitFor();await fit();await at('.album-card img').evaluate(img=>img.decode());await shot('album');
  await hit('#desk [data-public-like]');await at('#desk [data-public-like][aria-pressed="true"]').waitFor();
  await hit('[data-post="post1"]');await at('#publicMemoryPanel .memory-comments').waitFor();
  await hit('#publicMemoryPanel .public-memory-panel__close');
  await hit('[data-desk="ask"]');await at('#aiQuestionInput').waitFor();await fit();await shot('ask');
  const badge=n=>at('[data-desk="mine"][data-unread="'+n+'"]').waitFor();
  await badge(1);
  await p.evaluate(()=>{localStorage.setItem('published','1');window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))});
  await badge(2);
  await p.reload();await badge(2);
  await hit('[data-desk="mine"]');await at('[data-my-filter="received"]').waitFor();await fit();await p.keyboard.press('Escape');
  await at('#myMemoryPanel [data-my-filter="received"]').waitFor();await shot('mine');
  await badge(2);assert.match(await at('[data-view-approvals]').innerText(),/九眼桥.*通过审核/);
  await p.evaluate(()=>window.failRead=true);
  await hit('[data-view-approvals]');await at('[data-approval-error]:not(:empty)').waitFor();await badge(2);
  await p.evaluate(()=>window.failRead=false);
  await hit('[data-my-filter="approved"]');await at('.my-badge.is-unlocked').waitFor();await badge(1);
  assert(await at('[data-view-approvals]').isHidden());
  await p.reload();await badge(1);
  // No comment or reply at all: returning after approval is sufficient.
  await p.evaluate(()=>{localStorage.setItem('noComments','1');localStorage.removeItem('read')});
  await p.reload();await badge(1);
  await hit('[data-desk="mine"]');await at('[data-view-approvals]').waitFor();
  assert(!await at('[data-my-filter="received"]').getAttribute('data-unread'));
  await shot('approval');
  await hit('[data-view-approvals]');await at('[data-desk="mine"]:not([data-unread])').waitFor();
  await p.reload();await p.waitForFunction(()=>window.tuhuiDesk && Array.isArray(myContributionData?.unreadApprovals));
  assert.equal(await at('[data-desk="mine"]').getAttribute('data-unread'),null);
  await hit('[data-desk="write"]');await at('#memoryText').fill('保留未投稿的草稿');await hit('[data-account]');await at('input[name=email]').fill('reader2026@example.com');
  await at('input[name=code]').fill('123456');await shot('mail');
  assert(await p.evaluate(()=>Array.from(document.querySelectorAll('.memory-account-dialog input')).every(e=>
    getComputedStyle(e).fontFamily===getComputedStyle(document.querySelector('#memoryText')).fontFamily && getComputedStyle(e).letterSpacing==='normal')));
  await hit('[data-account-send]');await at('input[name=code]').fill('000000');await hit('[data-account-submit]');
  await at('[data-account-manage]').waitFor();
  assert.equal(await at('#memoryText').inputValue(),'保留未投稿的草稿');
  assert.deepEqual(errors,[]);console.log('PASS',width,'navigation, map, editor, five-photo submission, likes, comments, ask, badges, mail typography, project, approval on resume and reload, failed read retry');
 }catch(e){await shot('fail');throw e}finally{await p.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const checks=await Promise.allSettled([[390,844],[1440,940],[320,640]].map(d=>check(b,...d)));
for(const r of checks)if(r.status==='rejected'){console.error(r.reason.stack.slice(0,580));process.exitCode=1}
}finally{await b.close()}})();
