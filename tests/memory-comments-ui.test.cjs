// Isolated local browser + stubbed cloud. Never submits to production.
const {chromium}=require('/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  let file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));if(file===root)file=path.join(root,'index.html');
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(e,data)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream');res.end(data);});
});
// The homepage references a remote mirror; serve exactly those static assets from the checkout.
async function isolate(page,url){
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET')return route.abort();
    if(u.origin===url)return route.continue();
    if(!u.pathname.startsWith('/site-assets/'))return route.abort();
    const file=path.resolve(root,u.pathname.replace(/^\/site-assets\/[^/]+\//,''));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort();
    return route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
  });
}
let saved=[],attempts=[],lostOnce=true,listPage=null,failList=false;
function result(name,data,admin){
  if(name==='memoryComments'){
    if(data.action==='submit'){
      attempts.push(data.requestId);
      const parent=saved.find(c=>c.id===data.replyToId);
      const now=1792483000000+saved.length;
      if(!saved.some(c=>c.requestId===data.requestId))saved.push({...data,id:now+'-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',status:'approved',createdAt:now,
        ...(parent?{threadId:parent.threadId||parent.id,replyToName:parent.nickname}:{})});
      if(lostOnce){lostOnce=false;throw Error('模拟响应中断');}
      return {ok:true,id:saved.find(c=>c.requestId===data.requestId).id,status:'approved',message:parent?'回复已发表。':'评论已发表。'};
    }
    if(data.action==='list'&&failList){failList=false;throw Error('模拟列表失败');}
    if(data.action==='list'&&listPage){return {ok:true,items:[listPage[data.cursor?1:0]],nextCursor:data.cursor?null:'next'};}
    if(data.action==='list')return {ok:true,items:saved.filter(c=>c.status==='approved').reverse(),nextCursor:null};
    if(data.action==='queue'){assert(admin);return {ok:true,items:saved.filter(c=>data.status==='all'||c.status===data.status).reverse().map(c=>({...c,pointName:'四川大学',parentPublic:true,parentText:'用于本地自检的原帖正文。'})),nextCursor:null};}
    if(data.action==='delete'){assert(admin);saved.find(c=>c.id===data.id).status='deleted';return {ok:true,status:'deleted'};}
  }
  if(name==='getReviewQueue')return {ok:true,items:[],stats:{total:0,published:0,notPublished:0,awaiting:0,rejected:0,other:0},matchingCount:0};
  if(name==='siteAnalytics')return {ok:true,pv:0,uv:0,days:[],pages:[]};
  return {ok:true,items:[],memories:[]};
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({headless:true,channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.exposeFunction('commentTestCall',({name,data})=>({result:result(name,data,false)}));
    await isolate(page,url);
    await page.route('**/cloudbase.full.js*',r=>r.fulfill({contentType:'text/javascript',body:'window.cloudbase={init:()=>({auth:{getSession:async()=>({error:new Error("Local test only")})}})};'}));
    await page.goto(url);
    await page.waitForFunction(()=>document.querySelectorAll('.map-marker').length>0);
    await page.evaluate(()=>{
      cloudApp={callFunction:window.commentTestCall};cloudReady=true;
      approvedMemoriesByPoint=new Map([['sichuandaxue',[{id:'p',pointId:'sichuandaxue',pointName:'四川大学',publicContent:'用于本地自检的校园记忆。',likeCount:0}]]]);
      ensurePublicMemoryPanel();publicArchivePlaces=collectPublicMemoryPlaces();publicMemoriesError='';publicMemoriesLoaded=true;
      document.querySelector('#publicMemoryPanel').hidden=false;document.body.classList.add('modal-open');renderPublicFeed();
    });
    // Personal inbox distinguishes posts sharing a place and fetches bodies on expansion.
    const mine=await browser.newPage();await isolate(mine,url);
    await mine.route('**/cloudbase.full.js*',r=>r.abort());
    await mine.goto(url);
    await mine.evaluate(()=>{
      ensureMyMemoryPanel();document.querySelector('#myMemoryPanel').hidden=false;
      myContributionData={items:['a','b'].map(id=>({id,status:'approved',pointName:'九眼桥',originalContent:'投稿'+id})),sentCount:2,receivedCounts:{a:21,b:0}};
      cloudApp={callFunction:async({name,data})=>{
        if(name==='getMyContributions'&&data.view==='sentComments')return {result:{ok:true,items:[data.cursor?{text:'原帖撤下的留言',createdAt:1000}:{id:'sent1',memoryId:'post2',pointName:'九眼桥',excerpt:'第二篇文章',text:'<i>我写的评论</i>',createdAt:2000}],nextCursor:data.cursor?null:'next'}};
        if(name==='getPublicMemories')return {result:{ok:true,memories:['post2','a'].map(id=>({id,status:'approved',pointName:'九眼桥',originalContent:id==='post2'?'第二篇文章':'投稿a',pointId:'jiuyanqiao'}))}};
        if(name==='memoryComments')return {result:{ok:true,items:[]}};
        if(name!=='getMyContributions'||data.view!=='receivedComments'||data.memoryId!=='a')throw Error('留言对应的帖子有误');
        return {result:{ok:true,items:[{id:data.cursor||'first',nickname:'访客',text:data.cursor?'较早的留言':'<b>读者的留言</b>',createdAt:1000}],nextCursor:data.cursor?null:'second'}};
      }};
      renderMyMemoryPanel();
    });
    for(const width of [1440,390,320]){
      await mine.setViewportSize({width,height:844});
      await mine.locator('[data-my-filter="all"]').click();
      await mine.getByText('暂无留言',{exact:true}).waitFor();
      const received=mine.getByRole('button',{name:/21.*收到的留言/});
      await received.click();const post=mine.locator('.my-footprint-card');
      assert.equal(await post.count(),1);assert.match(await post.innerText(),/投稿a/);
      await post.locator('summary').click();
      await post.getByText('<b>读者的留言</b>',{exact:true}).waitFor();assert.equal(await post.locator('.memory-comment p b').count(),0);
      await post.getByRole('button',{name:'查看更多留言'}).click();await post.getByText('较早的留言').waitFor();
      assert.equal(await post.locator('.memory-comment').count(),2);assert(await post.evaluate(e=>e.scrollWidth<=e.clientWidth));
    }
    await mine.evaluate(()=>{cloudReady=true;});
    for(const width of [390,1440]){
      await mine.setViewportSize({width,height:844});
      await mine.getByRole('button',{name:/2.*我发出的留言/}).click();
      const sent=mine.locator('[data-sent-comments]');
      await sent.getByText('<i>我写的评论</i>',{exact:true}).waitFor();
      assert.equal(await sent.locator('i').count(),0);
      await sent.getByRole('button',{name:'查看更多留言'}).click();await sent.getByText('原帖已不可用').waitFor();
      assert.equal(await sent.locator('[data-sent-post]').count(),1);
      await sent.getByRole('button',{name:'查看原帖'}).click();
      await mine.locator('#publicMemoryPanelContent').getByText('第二篇文章',{exact:true}).first().waitFor();
      await mine.getByRole('button',{name:'← 返回我的留言'}).click();
      assert(await sent.isVisible());assert.equal(await sent.locator('article').count(),2);
    }
    await mine.locator('[data-my-filter="received"]').click();
    await mine.evaluate(()=>{
      const call=cloudApp.callFunction;
      const reply={id:'1792483000001-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',nickname:'小陈',createdAt:1792483000001,text:'我还记得那家面馆。',unread:true,memoryId:'post2',pointName:'九眼桥',excerpt:'东门外的面馆'};
      cloudApp.callFunction=async req=>{
        if(req.data.view==='replies')return {result:{ok:true,items:[reply]}};
        if(req.data.view==='readReplies'){window.seen=req.data.ids;return {result:{ok:true}};}
        if(req.name==='memoryComments'&&req.data.focusId)return {result:{ok:true,items:[{...reply,id:req.data.focusId}]}};
        return call(req);
      };
      Object.assign(myContributionData,{replyCount:1,unreadReplies:1});renderMyMemoryPanel();
    });
    await mine.locator('#myMemoryButton.has-unread-replies').waitFor({state:'attached'});
    await mine.locator('[data-my-filter="replies"].has-unread-replies').click();
    await mine.getByText('小陈 回复了你').waitFor();
    await mine.waitForFunction(()=>window.seen?.length===1&&!document.querySelector('.has-unread-replies'));
    await mine.getByRole('button',{name:'查看对话'}).click();
    await mine.locator('.memory-comments .memory-comment:focus').waitFor();
    await mine.getByRole('button',{name:'← 返回我的留言'}).click();
    await mine.locator('[data-my-filter="received"]').click();
    await mine.locator('[data-received-for="a"] summary').click();
    await mine.locator('[data-compose-reply]').click();
    await mine.locator('.comment-target:not([hidden])').waitFor();
    assert(await mine.locator('.memory-comments textarea').evaluate(el=>el===document.activeElement));
    await mine.getByRole('button',{name:'← 返回我的留言'}).click();
    // A direct photo comment alerts its author before opening the inbox. Reading
    // one post must leave both the other post and unrelated replies untouched.
    await mine.evaluate(()=>{
      const call=cloudApp.callFunction;
      cloudApp.callFunction=async req=>{
        if(req.data.view==='readReceived'){window.readPost=req.data;return {result:{ok:true}};}
        const r=await call(req);
        if(req.data.view==='receivedComments')r.result.items[0].unread=true;
        return r;
      };
      Object.assign(myContributionData,{unreadReceived:{a:1,b:1},receivedCounts:{a:21,b:1},unreadReplies:1});
      renderMyMemoryPanel();
    });
    assert.equal(await mine.locator('#myMemoryButton').getAttribute('data-unread'),'3');
    await mine.locator('[data-my-filter="received"][data-unread="2"]').click();
    assert.equal(await mine.evaluate(()=>window.readPost),undefined);
    await mine.locator('[data-received-for="a"] summary[data-unread="1"]').click();
    await mine.waitForFunction(()=>document.querySelector('#myMemoryButton').dataset.unread==='2');
    assert.deepEqual(await mine.evaluate(()=>window.readPost),{view:'readReceived',memoryId:'a',ids:['first']});
    assert.equal(await mine.locator('[data-received-for="b"] summary').getAttribute('data-unread'),'1');
    assert.equal(await mine.locator('[data-my-filter="replies"]').getAttribute('data-unread'),'1');
    await mine.evaluate(()=>{myContributionData.receivedCounts=null;renderMyMemoryPanel();});
    await mine.locator('[data-retry-my-memory]').waitFor();
    await mine.evaluate(()=>{myContributionData.receivedCounts={a:0,b:0};renderMyMemoryPanel();});
    await mine.getByText('还没有收到留言。').waitFor();
    // One native file selection per slot, five files total, replacement/removal before any upload.
    await mine.evaluate(()=>{closeMyMemoryPanel();return openContributionModal(allPoints[0]);});
    const imageInput=mine.locator('#contributionImages');
    assert.equal(await imageInput.getAttribute('multiple'),null);
    for(const [slot,name] of [[2,'c.png'],[0,'a.png'],[1,'b.png'],[1,'replacement.png'],[3,'d.png'],[4,'e.png']]){
      const chosen=mine.waitForEvent('filechooser');
      await mine.locator(`[data-photo-slot="${slot}"]`).click();
      const chooser=await chosen;assert.equal(chooser.isMultiple(),false);
      await chooser.setFiles({name,mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')});
    }
    assert.deepEqual(await mine.evaluate(()=>getSelectedImages().map(f=>f.name)),['a.png','replacement.png','c.png','d.png','e.png']);
    await mine.getByText('已选满 5 张，可点击照片更换。').waitFor();
    await mine.locator('[data-remove-photo="0"]').click();
    assert.equal(await mine.evaluate(()=>getSelectedImages().length),4);
    await mine.close();
    console.log('PASS: personal received-comments filter, per-post counts, pagination, empty/error states, desktop/mobile.');
    const entry=page.locator('[data-public-comments="p"]');
    assert.equal(await entry.innerText(),'评论');
    await entry.click();
    await page.getByText('暂无评论',{exact:true}).waitFor();
    const area=page.locator('.memory-comments'),editor=area.locator('textarea'),nick=area.locator('[name=nickname]'),consent=area.locator('[name=consent]');
    assert(await area.locator('h3').evaluate(el=>el===document.activeElement));
    assert.equal(await nick.isVisible(),false);
    assert.equal(await editor.getAttribute('rows'),'2');
    assert.equal(await consent.isChecked(),false);
    assert(await area.evaluate(s=>!!(s.querySelector('form').compareDocumentPosition(s.querySelector('[data-comments-list]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await editor.fill('测试未同意');
    await area.getByRole('button',{name:'发表',exact:true}).click();
    assert.equal(attempts.length,0);
    for(const width of [320,390]){
      await page.setViewportSize({width,height:width===320?568:844});
      assert(await area.evaluate(s=>s.scrollWidth<=s.clientWidth && document.documentElement.scrollWidth<=innerWidth));
    }
    await area.locator('summary').click();
    await page.locator('[name=nickname]').fill('<b>读者</b>');
    const text='这段记忆让我想到自己的校园生活。<img src=x onerror=alert(1)>';
    await page.locator('.memory-comment-form textarea').fill(text);
    await page.locator('[name=consent]').check();
    await page.getByRole('button',{name:'发表',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('[data-comment-result]').textContent.includes('模拟响应中断'));
    assert.equal(await page.locator('.memory-comment-form textarea').inputValue(),text);
    await page.getByRole('button',{name:'发表',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('[data-comment-result]').textContent.includes('评论已发表'));
    assert.equal(attempts[0],attempts[1]);assert.equal(saved.length,1);await page.locator('.memory-comment').waitFor();assert.equal(await page.locator('.memory-comment').count(),1);
    assert.equal(await nick.isVisible(),false);
    assert.equal(await consent.isChecked(),false);
    await page.setViewportSize({width:1440,height:1000});
    // Curator sees every submitted comment immediately, with original-post context.
    const admin=await browser.newPage({viewport:{width:1440,height:1000}});
    admin.on('pageerror',e=>errors.push(e.message));
    await admin.exposeFunction('commentTestCall',({name,data})=>({result:result(name,data,true)}));
    await isolate(admin,url);
    await admin.route('https://static.cloudbase.net/**',r=>r.fulfill({contentType:'text/javascript',body:'window.cloudbase={init:()=>({auth:()=>({anonymousAuthProvider:()=>({signIn:async()=>{}})}),callFunction:window.commentTestCall})};'}));
    await admin.goto(url+'/admin.html');
    await admin.locator('#commentReviewTitle').click();
    const point=admin.locator('.comment-point > summary');
    await point.waitFor();
    assert.match(await point.innerText(),/四川大学/);
    assert.equal(await admin.locator('.comment-review-card:visible').count(),0);
    await point.click();
    await admin.locator('.comment-review-card').waitFor();
    await admin.locator('.comment-review-card summary').click();
    assert.equal(await admin.locator('.comment-review-text img').count(),0);
    assert.equal(await admin.locator('.comment-review-text').textContent(),text);
    await admin.screenshot({path:'/private/tmp/tuhui-comments-admin-desktop.png'});
    await admin.setViewportSize({width:390,height:844});
    assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await admin.screenshot({path:'/private/tmp/tuhui-comments-admin-mobile.png'});
    assert.equal(await admin.locator('[data-comment-filter]').inputValue(),'all');
    assert.equal(await admin.getByRole('button',{name:'通过并公开',exact:true}).count(),0);
    assert.equal(await admin.getByRole('button',{name:'删除评论',exact:true}).count(),1);
    await page.getByRole('button',{name:'刷新',exact:true}).click();
    await page.locator('.memory-comment').waitFor();
    assert.equal(await page.locator('.memory-comment p').textContent(),text);
    assert.equal(await page.locator('.memory-comment img').count(),0);
    assert.equal(await page.locator('.memory-comment strong b').count(),0);
    await page.locator('.memory-comments').scrollIntoViewIfNeeded();
    await page.screenshot({path:'/private/tmp/tuhui-comments-public-desktop.png'});
    await page.setViewportSize({width:390,height:844});
    await page.locator('.memory-comments').scrollIntoViewIfNeeded();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'/private/tmp/tuhui-comments-public-mobile.png'});
    // Deleting hides the public comment while preserving its entry in the all/deleted lists.
    await admin.getByRole('button',{name:'删除评论'}).waitFor();
    admin.once('dialog',d=>d.accept());
    await admin.getByRole('button',{name:'删除评论'}).click();
    await admin.getByText('评论已删除，公众不再可见，后台记录保留。',{exact:true}).waitFor();
    await page.getByRole('button',{name:'刷新',exact:true}).click();
    await page.getByText('暂无评论',{exact:true}).waitFor();
    assert.equal(saved[0].status,'deleted');
    assert.equal(await admin.locator('.comment-review-card').count(),1);
    assert.equal(await admin.getByRole('button',{name:'删除评论'}).count(),0);
    await admin.locator('[data-comment-filter]').selectOption('deleted');
    await admin.locator('.comment-point:not([open]) > summary').click();
    await admin.locator('.comment-review-card').waitFor();
    assert.equal(await admin.locator('.comment-review-text').textContent(),text);
    // Reply to a reply in the same thread. All records below are local fixtures.
    const rootId='1792483000001-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    saved.push({id:rootId,nickname:'小林',text:'以前放学，总从望江校区东门出去吃面。',status:'approved',createdAt:1792483000001});
    await area.locator('[data-comments-refresh]').click();
    await area.locator('[data-reply]').click();
    await editor.fill('是不是东门外那家牛肉面馆？');
    await area.locator('[data-cancel-reply]').click();
    assert.equal(await editor.inputValue(),'是不是东门外那家牛肉面馆？');
    await area.locator('[data-reply]').click();
    for(const [name,body] of [['小陈','是不是东门外那家牛肉面馆？'],['小林','对！老板还记得我不吃葱。']]){
      if(name==='小林')await area.locator('.comment-replies [data-reply]').click();
      await area.locator('summary').click();await nick.fill(name);await editor.fill(body);await consent.check();
      await area.getByRole('button',{name:'发表回复'}).click();
      await area.getByText(body,{exact:true}).waitFor();
    }
    assert.equal(saved[2].replyToId,rootId);assert.equal(saved[3].replyToId,saved[2].id);
    assert.equal(await area.locator('.comment-thread').count(),1);
    assert.equal(await area.locator('.comment-replies .comment-replies').count(),0);
    await area.locator('[data-toggle-replies]').click();
    assert.equal(await area.locator('.comment-replies article').count(),1);
    await area.getByText('展开全部 2 条回复').click();
    await area.getByText('回复 小陈',{exact:true}).waitFor();
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:width===1440?1000:844});
      await area.evaluate(e=>e.scrollIntoView({block:'start'}));
      assert(await area.evaluate(e=>e.scrollWidth<=e.clientWidth));
      if(process.env.REPLY_PREVIEW)await page.screenshot({animations:'disabled',path:path.join(process.env.REPLY_PREVIEW,'conversation-'+width+'.png')});
      await area.locator('[data-reply]').last().click();
      assert(await area.evaluate(e=>e.scrollWidth<=e.clientWidth));
      if(process.env.REPLY_PREVIEW)await page.screenshot({animations:'disabled',path:path.join(process.env.REPLY_PREVIEW,'editor-'+width+'.png')});
      await area.locator('[data-cancel-reply]').click();
    }
    await admin.locator('[data-comment-filter]').selectOption('all');
    await admin.locator('.comment-point:not([open]) > summary').click();
    await admin.locator('.is-reply blockquote').last().waitFor();
    assert.equal(await admin.locator('.is-reply blockquote').last().textContent(),saved[2].text);
    admin.once('dialog',d=>d.accept());
    await admin.locator('.is-reply [data-comment-delete]').first().click();
    await admin.getByText('评论已删除，公众不再可见，后台记录保留。',{exact:true}).waitFor();
    assert.equal(saved[1].status,'approved');assert.equal(saved[2].status,'deleted');assert.equal(saved[3].status,'approved');
    console.log('PASS: reply composer, cancellation, two-level thread, collapse, personal unread, deep link and individual moderation.');
    // The same point can occur on multiple queue pages.
    await admin.evaluate(async()=>{
      const section=document.querySelector('#commentReview').cloneNode(true);
      section.removeAttribute('data-mounted');
      section.querySelector('[data-comment-queue]').replaceChildren();
      document.querySelector('#commentReview').replaceWith(section);
      window.tuhuiComments.mountAdmin(section,{callFunction:async({data})=>({ok:true,
        items:(data.cursor?['四川大学']:['四川大学','文殊院']).map((pointName,i)=>({pointName,id:(data.cursor||'a')+i,status:'deleted',text:pointName})),
        nextCursor:data.cursor?null:'b'})});
    });
    await admin.locator('.comment-point').nth(1).waitFor();
    assert.match(await point.first().innerText(),/2 条/);
    await point.first().click();
    assert.equal(await admin.locator('.comment-review-card:visible').count(),2);
    await point.last().click();
    assert.equal(await admin.locator('.comment-review-card:visible').count(),1);
    await point.last().click();
    assert.equal(await admin.locator('.comment-review-card:visible').count(),0);
    listPage=[{id:'p1',nickname:'读者',text:'第1条',createdAt:1000},{id:'p2',nickname:'读者',text:'第2条',createdAt:2000}];
    const refresh=area.locator('[data-comments-refresh]');
    await refresh.click();await area.getByText('第1条',{exact:true}).waitFor();
    assert.equal(await area.locator('[data-comments-count]').textContent(),'');
    await area.getByRole('button',{name:'更多评论'}).click();
    await area.getByText('第2条',{exact:true}).waitFor();
    assert.equal(await area.locator('[data-comments-count]').textContent(),'（2）');
    failList=true;
    await refresh.click();await area.getByText(/模拟列表失败/).waitFor();
    assert.equal(await area.locator('.memory-comment').count(),2);
    await refresh.click();await area.getByRole('button',{name:'更多评论'}).waitFor();
    assert.equal(await area.locator('.memory-comment').count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS: post entry, immediate visibility, preserved draft/retry nonce, curator all-comments context/deletion and retained history, escaped text, desktop/mobile layouts and no page errors.');
    await page.evaluate(()=>{
      tuhuiPostcards.open({item:{pointName:'四川大学',pointId:'sichuandaxue',memoryNumber:'CD-000123'},
        text:'编号布局测试，不会提交或公开。',
        badges:[{key:'scuMemoryKeeper',title:'川大拾光者',unlocked:true,numberLabel:'No.010'},
          {key:'chengduLamplighter',title:'成都点灯人',unlocked:true,numberLabel:'No.012'}]});
    });
    await page.waitForFunction(()=>document.querySelector('[data-save]')&&!document.querySelector('[data-save]').disabled);
    assert.match(await page.locator('[data-memory-number]').textContent(),/CD—123/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'/private/tmp/tuhui-numbered-postcard-mobile.png'});
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('select[name=badge]').selectOption('chengduLamplighter');
    await page.waitForFunction(()=>!document.querySelector('[data-save]').disabled);
    await page.screenshot({path:'/private/tmp/tuhui-numbered-postcard-desktop.png'});
    console.log('PASS: shortened memory number and multiple numbered badges in real postcard preview, mobile/desktop.');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
