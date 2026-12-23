// 默认在本地拦截资源，不访问正式服务。可指定 ASK_PREVIEW_URL 调试旧版界面。
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const stub = `
window.__askTest={mode:'success',calls:[],pending:[]};
const originalTimeout=window.setTimeout;
window.setTimeout=(fn,ms,...args)=>originalTimeout(fn,ms===28000&&window.__askTest.mode==='timeout'?80:ms,...args);
window.cloudbase={init:()=>({auth:{getSession:async()=>({error:new Error('isolated UI test')})},callFunction:async({name,data})=>{
 if(name!=='askEvidenceQuestion')return {result:{ok:true,memories:[]}};
 const test=window.__askTest;test.calls.push(data);
 if(test.mode==='raw')return {result:{ok:true,route:'raw-evidence',retryable:true,evidenceCount:1,
   evidenceSources:[{title:'《成都街巷志》',page:'PDF第9页（右页）',sourceType:'user-provided-ocr',grade:'C',verificationStatus:'OCR待核',quote:'支矶石街原文节选。'}],
   answer:'结论\\n仅返回文献依据。\\n\\n文献依据\\n1｜《成都街巷志》｜PDF第9页（右页）\\n录入原文，待核验。'}};
 if(test.mode==='network')throw new Error('network request error');
 if(test.mode==='timeout')return new Promise(()=>{});
 if(test.mode==='hold')return new Promise(resolve=>test.pending.push(resolve));
 if(test.mode==='invalid')return {result:'invalid-json'};
 if(test.mode==='empty')return {result:{ok:true,answer:''}};
 if(test.mode.startsWith('MODEL_'))return {result:{ok:false,code:test.mode}};
 return {result:{ok:true,route:'realtime-model',sourceLabel:'实时检索生成',evidenceCount:1,answer:'结论\\n武侯祠攻心联由赵藩撰写。\\n\\n文献依据\\n1｜《成都街巷志》｜PDF第299—300页\\n1902年赵藩撰写攻心联。\\n证据 A'}};
}})};`;
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
 try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}), errors=[];
 page.setDefaultTimeout(5000);
 if(!process.env.ASK_PREVIEW_URL)await page.route('**/*',r=>{
   const file=new URL(r.request().url()).pathname.split('/').pop();
   if(['index.html','points.json','home.bundle.js','home.bundle.css'].includes(file))
     return r.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
   return r.abort();
 });
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/cloudbase.full.js*',route=>route.fulfill({contentType:'text/javascript',body:stub}));
 let pointsRequest;if(process.env.ASK_PREVIEW_URL)await page.route('**/points.json*',route=>{pointsRequest=route});
 if (process.env.ASK_LOCAL_BUNDLE) {
   for (const file of ['home.bundle.js','home.bundle.css']) {
     await page.route('**/'+file+'*', route=>route.fulfill({path:file}));
   }
 }
 await page.goto(process.env.ASK_PREVIEW_URL || 'https://preview.test/index.html',{waitUntil:'domcontentloaded'});
 const desk=!process.env.ASK_PREVIEW_URL;
 if(desk){
   await page.locator('[data-desk=ask]').click();
   const answers=[/九贤桥/,/九个桥洞/,/20世纪40年代/];
   for(const [index,answer] of answers.entries()){
     await page.locator('.ask-prompt').nth(index).click();
     assert.match(await page.locator('.is-latest-answer .ai-answer-paragraph').innerText(),answer);
     assert.ok(await page.locator('.is-latest-answer .ai-answer-references').count());
     await page.locator('#aiClearConversation').click();
   }
 }else await page.getByRole('button',{name:'02 问图 向馆藏文献提问'}).click();
 await page.locator('#aiPointSelect').selectOption('wuhouci');
 if(!desk)await pointsRequest.continue();
 await page.locator('.map-marker[data-point-id="wuhouci"].active').waitFor({state:"attached"});
 assert.match(await page.locator('#pointPickerCurrent').textContent(),/武侯祠/);
 const points = require('../points.json');
 const picker = page.locator('#aiPointSelect');
 assert.equal(await picker.locator('option').count(),points.length+1);
 for (const {id} of points) {
   await picker.selectOption(id);
   const marker = page.locator(`.map-marker[data-point-id="${id}"]`);
   assert.equal(await marker.evaluate(el=>el.classList.contains('active')),true,id);
   await picker.selectOption('all');
   if(desk)continue;
   await marker.evaluate(el=>el.click());
   assert.equal(await picker.inputValue(),id);
   assert.ok(await picker.isVisible());
 }
 await picker.selectOption('wuhouci');
 const input=page.locator('#aiQuestionInput'),send=page.locator('#aiSendButton'),latest=page.locator('.is-latest-answer');
 assert.equal(await page.locator('#aiSuggestions,#aiToggleSuggestions').count(),0);
 for (const [question, fact, pageNumber] of [
   ['清代成都满城和今天的宽窄巷子有什么关系？',/一部分街巷.*驻防城/,/第883—884页/],
   ['宽窄巷子是满城的一部分吗？',/一部分街巷/,/第37页/],
   ['满城就是现在的宽窄巷子吗？',/一部分街巷/,/第37页/],
   ['满城和宽窄巷子有何渊源？',/一部分街巷/,/第37页/],
   ['宽窄巷子就是少城吗？',/范围比今天的宽窄巷子大得多/,/第29页/],
   ['武侯祠的攻心联是谁在什么年代写的？',/赵藩.*1902年/,/第299—300页/],
   ['青羊宫的铜羊有什么来历？',/1723年.*张鹏翮.*1829年/,/第530页/],
   ['介绍一下大慈寺',/大慈寺/,/历史导读/],
   ['《成都通览》是怎样记载满城的官街和兵丁胡同的？',/八条.*三十三条.*统计口径/,/第37页/],
   ['万年场在成都哪里？',/双林路/,/历史导读/],
   ['杜甫草堂在《成都府图》上叫什么？',/少陵草堂/,/成都府图/],
   ['四川大学在古图上有标注吗？',/没有标注/,/四川大学/],
   ['为什么说宽窄巷子只是满城的一部分？',/保留.*一部分街巷/,/第37页/],
   ['满城是什么时候开始修建的？',/1721年动工/,/第28页/],
   ['老九眼桥是哪年拆掉的？',/1992年拆除/,/第127/],
   ['九眼桥是谁建的？',/余一龙/,/第126页/],
   ['武侯祠的攻心联上联是什么？',/能攻心则反侧自消/,/第299/],
   ['支机石在哪里？',/文化公园/,/历史导读/],
   ['四川大学和华西医科大学什么时候合并的？',/2000年/,/历史导读/],
   ['华西坝钟楼是哪一年建好的？',/1926年/,/历史导读/],
   ['青羊宫的铜羊有什么来历？',/张鹏翮/,/第530页/],
   ['那单角的是谁送的？',/张鹏翮/,/第530页/],
   ['介绍一下杜甫草堂',/浣花溪/,/历史导读/],
   ['这里在古图上叫什么？',/少陵草堂/,/成都府图/]
 ]) {
   await input.fill(question);await send.click();
   assert.match(await latest.innerText(),fact);
   assert.match(await latest.innerText(),pageNumber);
   if (question.includes('宽窄巷子'))assert.ok(await latest.locator('a:has-text("第37页")').getAttribute('href'));
 }
 assert.equal(await page.evaluate(()=>window.__askTest.calls.length),0);
 await page.locator('#aiClearConversation').click();
 await input.fill('这里在古图上叫什么？');await send.click();
 assert.match(await latest.innerText(),/标的是“武侯祠”/);
 await input.fill('武侯祠攻心联是谁写的，有什么政治背景？');
 await input.dispatchEvent('keydown',{key:'Enter',isComposing:true,keyCode:229});
 assert.equal(await page.evaluate(()=>window.__askTest.calls.length),0);
 await send.click();await latest.getByText('武侯祠攻心联由赵藩撰写。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__askTest.calls[0].pointId),'wuhouci');
 // 全库模式不携带原先的武侯祠上下文，也不跳到其他地图点位。
 await page.locator('#aiPointSelect').selectOption('all');
 assert.match(await input.getAttribute('placeholder'),/全部馆藏文献/);
 assert.match(await page.locator('#pointPickerCurrent').textContent(),/武侯祠/);
 await input.fill('大慈寺有哪些历史记载？');await send.click();
 await latest.getByText('武侯祠攻心联由赵藩撰写。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__askTest.calls.at(-1).pointId),'');
 assert.equal(await page.evaluate(()=>window.__askTest.calls.at(-1).question),'大慈寺有哪些历史记载？');
 await page.locator('#aiClearConversation').click();
 assert.equal(await page.locator('#aiPointSelect').inputValue(),'all');
 await page.locator('#aiPointSelect').selectOption('wuhouci');
 await input.fill('武侯祠攻心联是谁写的，有什么政治背景？');await send.click();
 await latest.getByText('武侯祠攻心联由赵藩撰写。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__askTest.calls.at(-1).pointId),'wuhouci');
 // 有页码时显示页码。
 assert.equal(await latest.locator('small.ai-answer-references').innerText(),'参考《成都街巷志》 · PDF第299—300页');
 await page.evaluate(()=>window.__askTest.mode='raw');
 for(const mode of ['raw','network','MODEL_TIMEOUT','MODEL_BUSY','empty','invalid','timeout']) {
   await page.evaluate(mode=>window.__askTest.mode=mode,mode);
   await input.fill('武侯祠的攻心联是什么时候出现的？');await send.click();
   await latest.locator('.ai-answer-paragraph').filter({hasText:'1902'}).waitFor();
   assert.match(await latest.innerText(),/赵藩/);
   assert.match(await latest.innerText(),/《成都街巷志》/);
   assert.doesNotMatch(await latest.innerText(),/未完成|重试|仅返回|暂时|支矶石/);
   assert.equal(await input.isEnabled(),true);
 }
 await page.evaluate(()=>window.__askTest.mode='success');
 // 同地点相似问法不会误用古图那道预置答案。
 await input.fill('九眼桥名称由来和历史长度是多少？');await send.click();
 await latest.getByText('武侯祠攻心联由赵藩撰写。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__askTest.calls.at(-1).question),'九眼桥名称由来和历史长度是多少？');
 await page.evaluate(()=>window.__askTest.mode='hold');
 await input.fill('武侯祠攻心联的政治背景是什么？');await send.click();
 await latest.getByText(/相关记载.*赵藩/).waitFor();
 await page.evaluate(()=>window.__askTest.pending.shift()({result:{ok:true,answer:'完整回答'}}));
 await latest.getByText('完整回答').waitFor();
 await input.fill('武侯祠的第一问');await send.click();
 await input.fill('武侯祠的第二问');await send.click();
 await page.locator('#aiPointSelect').selectOption('qingyanggong');
 await input.fill('青羊宫的第三问');await send.click();
 await input.fill('不能丢失的第四问');await send.click();
 assert.equal(await input.inputValue(),'不能丢失的第四问');
 await page.locator('#aiClearConversation').click();assert.match(await page.locator('#aiConnectionStatus').innerText(),/请等待/);
 await page.evaluate(()=>{window.__askTest.mode='success';window.__askTest.pending.shift()({result:{ok:true,answer:'第一问完成'}})});
 await page.waitForFunction(()=>window.__askTest.calls.at(-1)?.question==='青羊宫的第三问');
 const calls=await page.evaluate(()=>window.__askTest.calls.slice(-3));
 assert.deepEqual(calls.map(c=>c.pointId),['wuhouci','wuhouci','qingyanggong']);
 // 排队处理不得擦掉尚未提交的第四问。
 assert.equal(await input.inputValue(),'不能丢失的第四问');
 for(const [width,height] of [[1440,1000],[390,844],[320,640]]) {
   await page.setViewportSize({width,height});
   if(desk){
     const form=await page.locator('#aiAskForm').boundingBox();
     assert.ok(form.x>=0&&form.x+form.width<=width);
     assert.ok(await input.isVisible());
     assert.ok(await latest.isVisible());
     continue;
   }
   await page.locator('#mapAiDrawer').scrollIntoViewIfNeeded();
   assert.equal(await page.locator('#mapCanvas:visible,.map-hub-toolbar:visible,#pointPickerCurrent:visible,#mapDetailPanel:visible').count(),0);
   const drawer=await page.locator('#mapAiDrawer').boundingBox();
   assert.ok(drawer.width>=Math.min(850,width*.75),JSON.stringify(drawer));
   const box=await page.locator('#aiMessages').boundingBox();assert.ok(box.height>=240,JSON.stringify(box));
   const form=await page.locator('#aiAskForm').boundingBox();assert.ok(form.x>=0&&form.x+form.width<=width);
   assert.ok(await input.isVisible());
 }
 if(desk){assert.deepEqual(errors,[]);console.log('PASS: 3 suggestions, 7 failures, IME, queue, sources, 29 points, 3 viewports');return;}
 for(const mode of ['explore','memory']){
   await page.locator(`.map-entry-card[data-map-mode="${mode}"]`).click();
   await page.locator('#mapCanvas').waitFor();
   assert.ok(await page.locator('.map-hub-toolbar').isVisible());
 }
 const entry=page.locator('#mobileMemoryButton');
 for(const width of [320,390,440,860,1024,1440]){
   await page.setViewportSize({width,height:844});
   assert.ok(await entry.isVisible());
   assert.ok(await page.locator('#pointDetail .official-intro').isHidden());
   assert.ok(await page.locator('#pointDetail .type-pill').isHidden());
   assert.ok(await page.locator('#pointDetail .detail-memory-link').isVisible());
   assert.ok((await entry.boundingBox()).y<(await page.locator('.map-hub-toolbar').boundingBox()).y);
 }
 await entry.click();
 await page.locator('#contributionPlace').waitFor();
 assert.equal(await page.locator('#contributionPlace').inputValue(),await page.locator('#detailPointSelect').inputValue());
 await page.locator('.contribution-modal__close').click();
 await page.setViewportSize({width:390,height:844});
 await entry.click();
 await page.locator('#contributionPlace').waitFor({timeout:5000});
 assert.equal(await page.locator('#contributionPlace').inputValue(),await page.locator('#detailPointSelect').inputValue());
 await page.locator('.contribution-modal__close').click();
 await page.locator('.map-entry-card[data-map-mode="explore"]').click();
 assert.ok(await page.locator('#pointDetail .official-intro').isVisible());
 assert.ok(await entry.isHidden());
 const memoryTab=page.locator('.map-entry-card[data-map-mode="memory"]');
 await memoryTab.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
 await memoryTab.click();
 const rect=await entry.boundingBox();
 assert.ok(rect.y>=0 && rect.y+rect.height<=844);
 await page.locator('.mobile-project-entry').click();
 await page.locator('#projectDrawerContent .archive-metrics').waitFor();
 await page.locator('#projectDrawer button[aria-label="关闭"]').click();
 await page.locator('#projectDrawer').waitFor({state:'hidden'});
 await page.locator('.map-exit-button').click();
 await page.locator('#walkNext').click();
 assert.match(await page.locator('#walkProgressLabel').innerText(),/2\s*\/\s*6/);
 await page.locator('[data-close-citywalk]').click();
 // 缓存的首页可能没有新入口。保留其余标记，验证初始化能修复并打开表单。
 const oldPage=await browser.newPage({viewport:{width:440,height:900},isMobile:true,hasTouch:true});
 const legacyUrl=new URL(process.env.ASK_PREVIEW_URL || 'http://127.0.0.1:8775/');
 legacyUrl.searchParams.set('mode','memory');
 legacyUrl.hash='mapHub';
 await oldPage.route('**/*',async route=>{
   const request=route.request();
   if(request.isNavigationRequest()){
     const html=require('node:fs').readFileSync('index.html','utf8').replace(/<button[^>]*id="mobileMemoryButton"[^>]*>[^<]*<\/button>/,'');
     return route.fulfill({contentType:'text/html',body:html});
   }
   const asset=new URL(request.url()).pathname.split('/').pop();
   if(['home.bundle.css','home.bundle.js','points.json'].includes(asset))return route.fulfill({path:asset});
   if(asset==='cloudbase.full.js')return route.fulfill({contentType:'text/javascript',body:stub});
   return route.abort();
 });
 await oldPage.goto(legacyUrl.href,{waitUntil:'domcontentloaded'});
 const restored=oldPage.getByRole('button',{name:'留下我的城市记忆',exact:true});
 await restored.tap();
 assert.equal(await oldPage.locator('#contributionPlace').inputValue(),'jiuyanqiao');
 await oldPage.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: real UI init, IME, 7 failure paths, draft preservation, queue/context, 3 viewports');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
