// 1218 交互版。共用正式站的投稿、审核、留言、点赞和徽章服务。
function mountTuhuiDesk() {
 const places=allPoints, byId=new Map(places.map(p=>[p.id,p]));
 const label=p=>p.nameModern.split('（')[0];
 const esc=escapeHtml, simple=true, photoLimit=window.tuhuiImages.maxCount;
 const $=s=>document.querySelector(s);
const icons = {
 map:'M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21Z M9 3v15.5M15 5.5V21',
 ask:'M8.5 19H5l-3 2 1.1-5.1A9 9 0 0 1 2 11C2 6 6 3 12 3s10 3 10 8-4.5 8-10 8H8.5ZM9.6 8a2.5 2.5 0 0 1 4.8.9c0 2-2.4 2-2.4 3.5M12 15h.01',
 pen:'M15 5.5l3.5 3.6M4 20l4.8-1.2 12-12a2.6 2.6 0 0 0-3.6-3.6l-12 12L4 20ZM13 20h8',
 path:'M8 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM16 6a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0ZM8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9',
 user:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 9.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6.5 19c1-5.3 10-5.3 11 0',
 gallery:'M6 4h15v14H6zM3 7v14h15M6 15l4-4 3 3 3-3 5 5M16 8h.1',
 menu:'M3 5h18M3 12h18M3 19h18',
 eye:'M2 12C7 2 17 2 22 12 17 22 7 22 2 12ZM15.1 12a3.1 3.1 0 1 1-6.2 0 3.1 3.1 0 1 1 6.2 0Z',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 5',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',x:'M5 5l14 14M19 5 5 19',
 fit:'M9 4H4v5M15 4h5v5m0 6v5h-5M9 20H4v-5',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.4',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',arrow:'M3 12h18m-7-7 7 7-7 7',
 book:'M12 6v15C9 18 6 18 2 18V4c4-.5 7 0 10 2Zm0 0c3-2 6-2.5 10-2v14c-4 0-7 0-10 3',
 expand:'M14 3h7v7M21 3l-8 8M10 21H3v-7m0 7 8-8'
};
const svg = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
 const kinds={
  photo:['晒照片','照片里有谁？那天发生了什么？','写一句照片说明'],
  story:['写故事','那年，你和谁来过这里？还记得什么？','我的故事'],
  place:['地名线索','你听过这里的哪些老地名？在哪里见过这个叫法？','地名线索'],
  oral:['口述记忆','谁讲过这里的往事？用文字记下那段话。','口述记忆']
 };
 const outline=(path)=>`<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="${path}"/></svg>`;
 const heart=outline('M12 21 3.9 13C-2.3 6.1 6.8-1 12 6.4 17.2-1 26.3 6.1 20.1 13Z');
 const chat=outline('M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2ZM8 9h8M8 13h5');
 const placeIcon=outline('M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13Zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0');

 const tabs=[['write','个人投稿'],['public','公众记忆'],['ask','问图'],['mine','我的']];
 const desk=document.createElement('div');
 desk.id='desk';
   const art=key=>`<svg aria-hidden="true" viewBox="0 0 72 68"><use href="#object-${key}"/></svg>`;
   const focusTop=`<div class="desk-line"><button type="button" class="wordmark" data-open-project aria-label="舆上·成都，打开项目档案" aria-haspopup="dialog" aria-controls="projectDrawer"><img src="seal.svg" alt="">舆上·成都</button>
     <button data-lookup aria-label="搜索点位" title="搜索古今地名">${svg('search')}</button>
     <div class="access-modes" role="group" aria-label="使用模式">
      <button data-guest aria-pressed="true" title="当前为游客模式">游客</button>
      <button data-account-open data-account aria-pressed="false" title="使用邮箱验证码登录">登录</button>
     </div>
     <button data-more aria-label="更多服务" title="投稿指南、行走路线、项目档案">${outline('M5 12h.25M12 12h.25M19 12h.25')}</button></div>`;
   desk.innerHTML=`<div class="sky">
    ${focusTop}
    <form hidden id="deskSearch" role="search">${svg('search')}<input type="search" aria-label="查找点位，支持古今地名" enterkeyhint="search" autocomplete="off" placeholder="搜点位，试试九眼桥、文殊院"><button type="submit">搜索</button><button type="button" data-cancel-find aria-label="关闭搜索">×</button></form>
    <div class="desk-tabs" role="navigation" aria-label="栏目">${tabs.map(([key,name,obj])=>`<button data-desk="${key}">${obj?`<span>${art(obj)}</span>`:''}<b>${name}</b></button>`).join('')}</div>
    </div>
    <div class="desk-grid">
     <div id="stops" role="group" aria-label="点位列表">${simple?`<button data-pick-map aria-haspopup="dialog" aria-controls="join">${art('map-pin')}地图选点</button>`:''}${places.map(p=>`<button data-point-key="${p.id}" title="${esc(p.nameModern)}">${esc(label(p))}</button>`).join('')}
      <div id="noPoint" hidden>未找到<br>相关点位<button data-reset-search>清空搜索</button></div></div>
     <div id="rightPane" role="region" tabindex="0"></div>
    </div>`;
   document.body.append(desk);

 const join=document.createElement('dialog');
 join.id='join';
 join.setAttribute('aria-labelledby','joinTitle');
 join.innerHTML=`<div class="join-top"><h2 id="joinTitle"></h2><button aria-label="关闭">×</button></div><div id="joinBody"></div><div id="joinFoot"></div>`;
 document.body.append(join);
 const panel=$('#joinBody'),foot=$('#joinFoot');
 const close=()=>join.close();
 join.querySelector('.join-top button').onclick=close;
 join.onkeydown=e=>e.stopPropagation();
 function openPage(title,html,buttons=''){
   $('#joinTitle').textContent=title;
   panel.innerHTML=html;foot.innerHTML=buttons;
   if(!join.open)join.showModal();
   panel.scrollTop=0;
 }
 const stops=$('#stops'),pane=$('#rightPane'),search=$('#deskSearch input');
 const rows=[...stops.querySelectorAll('[data-point-key]')];
 const ask=document.createElement('section');
 ask.id='deskAsk';ask.hidden=true;
 ask.innerHTML=`<div class="ask-head"><h2>馆藏问答</h2></div>`;
 const reading=$('.ai-reading-desk');
 ask.append(reading);desk.querySelector('.desk-grid').append(ask);
 ask.querySelector('.ask-head').append($('#aiClearConversation'));
 const chats=$('#aiMessages');
 const startChat=()=>{
   const cover=new URL('media/optimized/chengdu-map-960.webp',STATIC_ASSET_BASE);
   chats.innerHTML=`<button class="ask-map" data-map-cover><img loading="lazy" src="${cover}" alt="成都府图"><span>成都府图</span></button>
   <h3>想了解成都的哪段往事？</h3>
   ${['九眼桥在古图中叫什么？','九眼桥的名字是怎么来的？','红牌楼因何得名？'].map(q=>`<button class="ask-prompt">${q}${svg('arrow')}</button>`).join('')}`;
 };
 startChat();
 $('#aiClearConversation').addEventListener('click',()=>{if(!chats.querySelector('.ai-thinking'))queueMicrotask(startChat)});
 const drafts=new Map();
 let point=places[0],tab='write',allPublic=true,busy=false,draft,editing=null,albumMode='photos',sequence=0;
 const remember=()=>drafts.set(draft.place.id,draft);
 const kindValue=kind=>({place:'place_name',oral:'oral_history'})[kind]||'general';
 const placeTitle=()=>esc(label(point));
 function compose(){
   draft=drafts.get(point.id)||{place:point,kind:'photo',text:'',files:[],photos:[],styleId:'original',writingIntent:'',rewrite:null,allow:false,rights:false};
   photoForm();
 }
 const photoControl=`<div id="slots"></div><input type="file" id="choosePhoto" multiple hidden accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif">
    <div id="photoError" role="status"></div>`;
 function bindEditor(){
   const field=$('#memoryText');
   field.oninput=()=>{
     field.setCustomValidity('');remember();
     if(field.value!==draft.text){
       draft.text=field.value;
       draft.rewrite=null;
       if(simple)syncStyle();
     }
     checkEditor();
   };
   paintSlots();
   checkEditor();
 }
 function checkEditor(){
   $('#counter').textContent=`${draft.text.length} / 1200`;
   const next=$('.preview-here');
   next.disabled=busy;
   next.firstChild.textContent=busy?'读取照片中':!draft.text.trim()&&draft.photos.some(Boolean)?'写几句后预览':'预览投稿';
 }
 function paintSlots(){
   const tray=$('#slots');
   const items=draft.photos.map((url,i)=>`<div>
    <button data-slot="${i}" aria-label="${url?'更换':'添加'}第${i+1}张照片">${url?`<img alt="第${i+1}张照片" src="${url}">`:svg('plus')}</button>
    ${url?`<button data-erase="${i}" aria-label="移除第${i+1}张照片">${svg('x')}</button>`:''}</div>`).join('');
   const count=draft.photos.length;
   tray.classList.toggle('empty',!count);
   tray.innerHTML=items+(count===photoLimit?'':`<div><button data-slot="${count}" class="add-batch" aria-label="添加照片，最多还可选${photoLimit-count}张">${count?svg('plus'):`<svg class="batch-art" aria-hidden="true" viewBox="0 0 72 68"><use href="#object-photo"/></svg><span><b>添加照片</b><span>一次最多选 ${photoLimit} 张</span></span>`}</button></div>`);
   $('#selectedPhotos').hidden=!count;
   $('#selectedPhotos span').textContent=`${count} / ${photoLimit}`;

 }
 function setPhoto(i,file){
   if(draft.photos[i])URL.revokeObjectURL(draft.photos[i]);
   if(file){draft.files[i]=file;draft.photos[i]=URL.createObjectURL(file)}
   else {draft.files.splice(i,1);draft.photos.splice(i,1)}
   $('#photoError').textContent='';remember();paintSlots();checkEditor();
 }
 function loadPhoto(i){
   const field=$('#choosePhoto'),feedback=$('#photoError'),target=draft;
   const adding=simple&&!target.photos[i];
   field.multiple=adding;
   field.value='';
   field.onchange=async()=>{
     const files=Array.from(field.files);
     if(!files.length||busy||target!==draft||!field.isConnected)return;
     field.value='';
     const capacity=adding?photoLimit-target.photos.length:1;
     if(files.length>capacity){
       feedback.textContent=adding?`每篇最多 ${photoLimit} 张，还能选 ${capacity} 张。请重新选择。`:'更换照片时请选择一张。';
       return;
     }
     busy=true;
     const editor=desk;
     editor.inert=true;
     checkEditor();

     try {
       const batch=[];
       window.tuhuiImages.validate(files);
       // 逐张解码，全部通过才加入草稿，防止一次选多张时漏图或覆盖旧图。
       for(const file of files){
         feedback.textContent=`正在读取照片 ${batch.length+1} / ${files.length}`;
         batch.push(await window.tuhuiImages.prepare(file));
       }
       if(adding){
         for(const image of batch){target.files.push(image);target.photos.push(URL.createObjectURL(image));}
         feedback.textContent='';
         remember();paintSlots();
       }else setPhoto(i,batch[0]);
     }catch(err){feedback.textContent=err.message}
     finally{
       editor.inert=false;busy=false;

       checkEditor();
       editor.querySelector('[data-slot="'+i+'"]')?.focus({preventScroll:true});
     }
   };
   field.click();
 }
 function approvalFields(prefix=''){
   return `<div class="approvals">
     <div><b>投稿授权</b><button type="button" data-both aria-controls="${prefix}allow ${prefix}rights"></button></div>
     <label><input id="${prefix}allow" type="checkbox" data-accept="allow">同意公开展示本次投稿</label>
     <div class="licence"><label><input id="${prefix}rights" aria-label="同意版权与使用授权声明" type="checkbox" data-accept="rights">同意</label><button type="button" data-terms>《版权与使用授权声明》</button></div>
   </div>`;
 }
 function syncApprovals(){
   for(const box of document.querySelectorAll('.approvals')){
     box.querySelectorAll('[data-accept]').forEach(check=>check.checked=draft[check.dataset.accept]);
     const both=draft.allow&&draft.rights;
     const btn=box.querySelector('[data-both]');
     btn.textContent=both?'取消全选':'一键勾选';
     btn.setAttribute('aria-pressed',String(both));
   }
   const finishButton=$('#joinFoot [data-go=finish]');
   if(finishButton)finishButton.disabled=!(draft.allow&&draft.rights);
 }
 function wireApprovals(container){
   const box=container.querySelector('.approvals');
   box.querySelector('[data-both]').onclick=()=>{
     draft.allow=draft.rights=!(draft.allow&&draft.rights);
     syncApprovals();
   };
   box.onchange=e=>{draft[e.target.dataset.accept]=e.target.checked;syncApprovals()};

   box.querySelector('[data-terms]').onclick=()=>window.open('./copyright-20260908.html','_blank','noopener');
   syncApprovals();
 }
 const exampleText=p=>`1998 年夏天，我和奶奶在${label(p)}合影。她的蒲扇我还留着。真想再挨着奶奶坐一会儿。`;
 const postText=d=>d.rewrite||d.text.trim();
 function syncStyle(){
   const name=getWritingStyle(draft.styleId).name;
   const status=draft.rewrite?'已采用 · ':draft.rewrite===''&&draft.styleId!=='original'?'用原文 · ':'';
   $('[data-style-picker] span').textContent=status+name;
 }
 // 选项先在弹层试用。关闭时不改草稿，只有明确采用的整理稿才会进入预览。
 function stylePicker(thenPreview=false){
   let styleId=draft.styleId,result='';
   const original=draft.text.trim(),ready=original.length>=10;
   openPage('文风偏好',`<section class="style-picker">
     <div id="deskwritingStyleGrid" role="group" aria-label="选择文风">
       ${WRITING_STYLES.map(s=>`<button type="button" data-writing-style="${s.id}">${esc(s.name)}</button>`).join('')}
     </div>
     <p id="styleNote"></p>
     <details class="style-intent" ${draft.writingIntent?'open':''}><summary>补充表达方向（选填）</summary>
      <textarea id="deskcontributionWritingIntent" aria-label="补充表达方向" maxlength="300" placeholder="比如，语气克制一点，尽量简短">${esc(draft.writingIntent)}</textarea>
     </details>
     ${ready?`<article><h3>原文</h3><p id="deskmemoryRewriteOriginal">${esc(original)}</p></article>`:''}
     <article class="sample-writing"><h3 id="draftLabel"></h3><p id="deskmemoryRewriteDraft" aria-live="polite"></p></article>
     ${ready?'':'<p class="style-help">写满 10 个字后，可对照原文和整理稿。</p>'}
    </section>`,ready?`<div class="style-choice"><button id="deskkeepOriginalMemory">保留原文</button><button class="next" id="deskuseRewriteDraft">采用整理稿</button></div>`:'<button class="next" id="saveStyle">保存偏好</button>',close);
   const intent=$('#deskcontributionWritingIntent');
   function refresh(){
     const style=getWritingStyle(styleId);
     for(const btn of panel.querySelectorAll('[data-writing-style]'))btn.setAttribute('aria-pressed',btn.dataset.writingStyle===style.id);
     $('#styleNote').textContent=style.tagline;
     $('#draftLabel').textContent=style.name+(ready?' · 整理稿':' · 示例');
     result=buildLocalMemoryDraft({originalContent:ready?original:exampleText(draft.place),writingIntent:intent.value,styleId,pointName:label(draft.place)});
     $('#deskmemoryRewriteDraft').textContent=result||'请在正文中写下你的故事';
     if(ready)$('#deskuseRewriteDraft').disabled=!result;
   }
   $('#deskwritingStyleGrid').onclick=e=>{
     const option=e.target.closest('[data-writing-style]');
     if(option){styleId=option.dataset.writingStyle;refresh()}
   };
   intent.oninput=refresh;
   function save(adopt){
     draft.styleId=styleId;
     draft.writingIntent=intent.value.trim();
     // null 表示还没确认，空字符串表示已选原文。示例文字不会写入投稿。
     draft.rewrite=ready?(adopt?result:''):null;
     remember();syncStyle();
     if(thenPreview)preview();else close();
   }
   if(ready){
     $('#deskkeepOriginalMemory').onclick=()=>save(false);
     $('#deskuseRewriteDraft').onclick=()=>save(true);
   }else $('#saveStyle').onclick=()=>save(false);
   refresh();
 }

 async function preview(){
   if(busy||editing)return;
   const field=$('#memoryText');
   if(!draft.text.trim()){field.setCustomValidity('请写一两句话介绍照片或故事。');field.reportValidity();return}
   if(draft.styleId!=='original'&&draft.rewrite===null&&draft.text.trim().length>=10){stylePicker(true);return}
   close();
   editing=draft;
   await openContributionModal(point,{...draft,fields:{
     pointId:point.id,contributionContent:draft.text,contributionWritingIntent:draft.writingIntent,
     contributionTime:draft.time||'',contributionContact:draft.contact||'',contributionMemoryType:kindValue(draft.kind),
     style:draft.styleId,draft:draft.rewrite||undefined,accepted:!!draft.rewrite,
     meta:draft.rewrite?{engine:'local'}:null
   }});
 }
 function returnToEditor(modal){
   if(!editing)return;
   const saved=editing;
   editing=null;
   saved.photos.forEach(url=>URL.revokeObjectURL(url));
   drafts.delete(saved.place.id);
   if(!modal.querySelector('#contributionForm').hidden){
     const chosen=activeContributionPoint||saved.place;
     const files=getSelectedImages();
     const get=id=>modal.querySelector('#'+id).value;
     const type=get('contributionMemoryType');
     const next={...saved,place:chosen,files,photos:files.map(file=>URL.createObjectURL(file)),text:get('contributionContent'),
        writingIntent:get('contributionWritingIntent'),styleId:selectedWritingStyle,
        time:get('contributionTime'),contact:get('contributionContact'),kind:type==='place_name'?'place':type==='oral_history'?'oral':saved.kind==='story'?'story':'photo',
        rewrite:currentRewriteAccepted?currentRewriteDraft:'',allow:$('#consentToPublish').checked,rights:$('#rightsConfirmed').checked};
     drafts.set(chosen.id,next);point=chosen;
   }
   if(tab==='write'){compose();highlight()}
 }
   function scene(){
     const img=point.currentImagePreview||point.oldImagePreview;
     const title=placeTitle();
     const note=esc(point.nameModern.slice(label(point).length).replace(/^（(?:今|现)?(.+一带)）$/,'（今$1）'));
     return `<button class="place-scene" data-scene aria-label="查看${title}${note}图像">
        <img src="${esc(img)}" alt="${point.currentImagePreview?'今景':'古图局部'}">
        <span>${title}${note?`<small>${note}</small>`:''}</span>${simple?'':svg('expand')}
      </button>`;
   }
   function photoForm(){
     const text=point.extended.trim()||point.quick.trim();
       const sample='例如，'+exampleText(point);
     const placeholder=()=>draft.kind==='photo'?sample:kinds[draft.kind][1];
     pane.innerHTML=`<div class="scene-frame">${scene()}
        <button data-expand-guide aria-label="展开${placeTitle()}历史导读" title="历史导读" aria-expanded="false" aria-controls="guideText">导读</button>
      </div>
      <section class="place-intro" id="guideText" hidden>
       <div class="history-tools"><h2>历史导读</h2>${point.oldImagePreview&&point.currentImagePreview?`<button data-scene>${svg('gallery')}古今对照</button>`:''}</div>
       ${renderParagraphs(text)}
       <details><summary>地点信息</summary><div>${esc(point.nameModern)} · ${esc(point.type)} · ${esc(getStatusLabel(point))}</div><div>古图标注　${esc(point.nameAncient)}</div></details>
       <div class="source-tools"><button data-sources data-context="${point.id}">文献出处${svg('right')}</button><button data-collapse-guide>收起导读${svg('right')}</button></div>
      </section>
      <section class="write-here">
       <div class="file-head" id="selectedPhotos" hidden><b>投稿照片</b><span aria-live="polite"></span></div>
       ${photoControl}
       <div class="desk-section"><h2><label class="kind-picker"><select aria-label="投稿类型">${['photo','story','place','oral'].map(k=>`<option value="${k}" ${draft.kind===k?'selected':''}>${k==='photo'?'照片说明':kinds[k][2]}</option>`).join('')}</select>${svg('right')}</label></h2><span id="counter"></span></div>
       <div class="write-paper"><textarea id="memoryText" aria-label="照片说明或故事" required maxlength="1200" placeholder="${esc(placeholder())}">${esc(draft.text)}</textarea></div>
       <button type="button" data-style-picker aria-haspopup="dialog" aria-controls="join"><b>文风偏好</b><span></span>${svg('right')}</button>
       ${approvalFields('write-')}
       <button class="preview-here" data-go="preview">预览投稿${svg('arrow')}</button>

      </section>`;
     const guideButton=$('[data-expand-guide]'),guideText=$('#guideText');
     function expand(on){
       guideButton.setAttribute('aria-expanded',String(on));
       guideButton.setAttribute('aria-label',`${on?'收起':'展开'}${label(point)}历史导读`);
       guideButton.textContent=on?'收起':'导读';
       guideButton.title=on?'收起历史导读':'历史导读';
       guideText.hidden=!on;
       if(!on){pane.scrollTop=0;guideButton.focus({preventScroll:true})}
     }
     guideButton.onclick=()=>expand(guideText.hidden);
     $('[data-collapse-guide]').onclick=()=>expand(false);
     $('.kind-picker select').onchange=e=>{
       draft.kind=e.target.value;
       $('#memoryText').placeholder=placeholder();
       if(withContent(draft))remember();
     };
     $('[data-style-picker]').onclick=()=>stylePicker();
     bindEditor();wireApprovals(pane);syncStyle();
   }

 const firstCovers=6, warmedCovers=new Map();
 const count=m=>m.imageFileIds?.length||Number(m.imageCount)||0;
 const publicList=()=>sortPublicMemories([...approvedMemoriesByPoint.values()].flat());
 const coverUrl=src=>memoryPreviewUrl(src,matchMedia('(max-width: 500px)').matches?320:480);
 const resolveCovers=items=>resolveMemoryImageUrls(items.map(m=>({
   imageFileIds:m.imageFileIds?.slice(0,1),imageUrls:m.imageUrls
 })));
 let coverObserver,warming;
 // Use only the first six thumbnails from the fully approved, sorted feed.
 // A click during signing joins that request. Never prefetch an original.
 async function warmAlbum(){
   const net=navigator.connection;
   if(tab!=='write'||location.hash||document.hidden||net?.saveData||/2g/.test(net?.effectiveType))return;
   const epoch=publicReadEpoch;
   const task=resolveCovers(publicList().filter(count).slice(0,firstCovers));
   warming=task;
   try{
     const covers=await task;
     if(epoch!==publicReadEpoch||tab!=='write'||document.hidden)return;
     for(const cover of covers){
       const src=cover.imageUrls?.[0];
       if(!src)continue;
       const url=coverUrl(src);
       if(url===src||warmedCovers.has(url))continue;
       const img=new Image();
       img.decoding='async';
       img.src=url;
       warmedCovers.set(url,img);
     }
   }finally{if(warming===task)warming=null}
 }
 function showAlbum(){
   coverObserver?.disconnect();
   const all=publicList();
   let list=all.filter(m=>allPublic||m.pointId===point.id);
   if(albumMode==='photos')list.sort((a,b)=>Number(!!count(b))-Number(!!count(a)));
   if(albumMode==='text')list=list.filter(m=>!count(m));
   const options=[['photos','照片优先'],['popular','按点赞数'],['text','只看文字']];
   function card(m,i){
     const id=esc(m.id),name=esc(byId.has(m.pointId)?label(byId.get(m.pointId)):m.pointName||'成都');
     const place=`<span class="album-place">${placeIcon}${name}</span>`;
     const cover=`<span class="missing-picture" data-cover="${i}">照片加载中…</span>`;
     return `<article class="mem-tile actual-post album-card ${count(m)?'':'is-letter'}" data-public-memory-id="${id}">
       <button class="tile-open" data-post="${id}">${count(m)?`<span class="tile-image">${cover}${count(m)>1?`<span class="real-n">${svg('gallery')}${count(m)}</span>`:''}${place}</span>`:place}
       <strong>${esc(Array.from(memoryDisplayText(m)||'影像记忆').slice(0,130).join(''))}</strong></button>
       <div class="tile-bottom"><button data-like data-public-like="${id}" aria-label="点赞" aria-pressed="${!!m.likedByMe}">${heart}<span>${memoryLikeCount(m)}</span></button>
       <button data-post="${id}" data-comments aria-label="查看和写留言">${chat}留言</button></div><span role="status" data-like-status></span></article>`;
   }
   pane.innerHTML=`<div class="feed-heading album-heading"><div>
    ${allPublic?`<h2>全部点位 <span>${list.length} 篇</span></h2>`:`<button data-switch-feed>${svg('left')}全部</button><h2>${placeTitle()}</h2>`}</div>
    <label><select aria-label="浏览方式">${options.map(([k,name])=>`<option value="${k}" ${k===albumMode?'selected':''}>${name}</option>`).join('')}</select>${svg('right')}</label></div>
    <div class="feed-posts album">${list.map(card).join('')||'<p class="empty-msg">暂时没有符合条件的投稿。</p>'}</div>`;
   pane.querySelector('select').onchange=e=>{albumMode=e.target.value;pane.scrollTop=0;showAlbum()};
   // Request only cover URLs here. The other photos belong to the opened post.
   async function loadCovers(slots){
     if(!slots.length)return;
     if(warming)await warming;
     if(!slots[0].isConnected)return;
     const covers=await resolveCovers(slots.map(slot=>list[slot.dataset.cover]));
     slots.forEach((slot,i)=>{
       if(!slot.isConnected)return;
       const src=covers[i].imageUrls?.[0];
       if(!src){slot.textContent='照片暂未加载';return}
       const url=coverUrl(src),ready=warmedCovers.get(url);
       warmedCovers.delete(url);
       const img=ready&&(!ready.complete||ready.naturalWidth)?ready:new Image();
       img.alt=slot.parentNode.querySelector('.album-place').textContent+'投稿照片';
       img.dataset.memoryOriginal=src;
       if(!img.src)img.src=url;
       slot.replaceWith(img);
     });
   }
   const slots=[...pane.querySelectorAll('[data-cover]')];
   if(!slots.length)return;
   if(!window.IntersectionObserver){void loadCovers(slots);return}
   void loadCovers(slots.slice(0,firstCovers));
   coverObserver=new IntersectionObserver((entries,observer)=>{
     const near=entries.filter(e=>e.isIntersecting).map(e=>e.target);
     near.forEach(slot=>observer.unobserve(slot));
     void loadCovers(near);
   },{root:pane,rootMargin:'160px 0px'});
   slots.slice(firstCovers).forEach(slot=>coverObserver.observe(slot));
 }
 function syncLikes(){
   if(tab!=='public')return;
   const posts=new Map([...approvedMemoriesByPoint.values()].flat().map(m=>[m.id,m]));
   for(const b of pane.querySelectorAll('[data-public-like]')){
     const m=posts.get(b.dataset.publicLike);
     if(!m)continue;
     b.setAttribute('aria-pressed',String(m.likedByMe));b.setAttribute('aria-label',m.likedByMe?'取消点赞':'点赞');
     b.querySelector('span').textContent=memoryLikeCount(m);
   }
 }
 async function loadAlbum(version){
   pane.innerHTML='<p role="status">正在读取公众记忆…</p>';
   const ok=await loadApprovedMemories();
   if(version!==sequence)return;
   if(!ok){pane.innerHTML='<p role="status">公众记忆暂时无法读取。</p><button data-reload>重试</button>';return}
   showAlbum();
 }
 function highlight(){
   rows.forEach(b=>b.setAttribute('aria-pressed',String((tab!=='public'||!allPublic)&&b.dataset.pointKey===point.id)));
 }
 function find(on){
   $('#deskSearch').hidden=!on;$('.desk-line').hidden=on;
   if(on)search.focus();
   else{search.value='';rows.forEach(b=>b.hidden=false);$('#noPoint').hidden=true}
 }
 search.oninput=()=>{
   const term=search.value.trim().replace(/\s/g,'').toLowerCase();
   rows.forEach((b,i)=>b.hidden=![places[i].nameModern,places[i].nameAncient,places[i].id].some(a=>String(a).toLowerCase().includes(term)));
   $('#noPoint').hidden=rows.some(b=>!b.hidden);stops.scrollTop=0;
 };
 $('#deskSearch').onsubmit=e=>{e.preventDefault();const b=rows.find(b=>!b.hidden);if(b)open(tab,b.dataset.pointKey)};
 function open(next,id){
   if(!tabs.some(([key])=>key===next))return;
   const version=++sequence;
   coverObserver?.disconnect();
   if(!$('#myMemoryPanel').hidden && next!=='mine')closeMyMemoryPanel();
   if(byId.has(id))point=byId.get(id);
   find(false);
   const previous=tab;
   tab=next;desk.dataset.current=tab;
   desk.querySelectorAll('.desk-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.desk)));
   if(tab==='public'){allPublic=!id;if(previous!==tab)albumMode='photos'}
   stops.hidden=pane.hidden=$('[data-lookup]').hidden=tab==='ask'||tab==='mine';
   ask.hidden=tab!=='ask';
   highlight();
   pane.setAttribute('aria-label',tab==='public'?'公众记忆':label(point)+' · 个人投稿');
   if(!stops.hidden)stops.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
   pane.scrollTop=0;
   if(tab==='write')compose();
   if(tab==='public')loadAlbum(version);
   if(tab==='mine'){
     document.body.style.setProperty('--desk-head',desk.querySelector('.sky').offsetHeight+'px');
     openMyMemoryPanel();
   }
   if(tab==='ask'&&!$('#aiQuestionInput').value){
     const select=$('#aiPointSelect');select.value=previous==='public'&&allPublic?'all':point.id;
     select.dispatchEvent(new Event('change',{bubbles:true}));
   }
 }
 function mapPicker(){
   const canvas=$('#mapCanvas'),holder=canvas.parentNode;
   openPage('地图选点',`<div id="mapPicker"><div class="pick-scroll"></div><div class="pick-tools"><button data-zoom="1.4" aria-label="放大">＋</button><button data-zoom="1">复位</button><button data-zoom=".72" aria-label="缩小">−</button></div></div>`);
   const frame=$('.pick-scroll');
   frame.append(canvas);
   let zoom=1;
   function size(factor){
     const center=(frame.scrollLeft+frame.clientWidth/2)/Math.max(frame.scrollWidth,1);
     zoom=factor===1?1:Math.min(4,Math.max(1,zoom*factor));
     canvas.style.width=zoom*100+'%';frame.scrollLeft=center*frame.scrollWidth-frame.clientWidth/2;
     requestAnimationFrame(layoutMapLabels);
   }
   join.classList.add('show-map');size(1);
   function choose(e){
     const b=e.target.closest('[data-point-id]');
     if(b){e.stopPropagation();close();open(tab,b.dataset.pointId)}
     const z=e.target.closest('[data-zoom]');if(z)size(Number(z.dataset.zoom));
   }
   panel.addEventListener('click',choose,true);
   join.addEventListener('close',()=>{
     panel.removeEventListener('click',choose,true);join.classList.remove('show-map');
     canvas.style.removeProperty('width');holder.append(canvas);
   },{once:true});
 }
 function showScene(){
   const pics=[[point.oldImagePreview,point.nameAncient,'古图'],[point.currentImagePreview,point.nameModern,'今景']];
   openPage(placeTitle(),pics.filter(([url])=>url).map(([url,name,key])=>`<figure><img alt="${key}" src="${esc(url)}"><figcaption>${key}　${esc(name)}</figcaption></figure>`).join(''));
 }
 function identity(){
   const logged=window.tuhuiAccount.signedIn();
   const button=$('[data-account]');button.textContent=logged?'已登录':'登录';
   button.setAttribute('aria-pressed',String(logged));button.title=logged?'账号管理':'使用邮箱验证码登录';
   $('[data-guest]').setAttribute('aria-pressed',String(!logged));
 }
 function more(){
   openPage('更多服务',`<div class="more-panel"><button data-help>${svg('book')}投稿指南</button><button data-restore>${svg('pen')}打开暂存稿</button><button data-walk>${svg('path')}行走路线</button><button data-archive>${svg('gallery')}项目档案</button></div>`);
 }
 join.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-help'))openPage('投稿指南','<h3>1　选择点位</h3><p>点左侧地名，或在古图上选点。点图片右下角的“导读”，了解这里的历史。</p><h3>2　留下照片和故事</h3><p>一次最多选 5 张，也可以只写文字。写下时间、人物、地点和你的感想。</p><h3>3　预览并投稿</h3><p>选择文风，核对两项授权后确认投稿。在“我的”查看审核进度、留言和徽章。</p>');
   else if(b.hasAttribute('data-restore')){close();openContributionModal(null)}
   else if(b.hasAttribute('data-archive')){close();setProjectDrawer(true)}
   else if(b.hasAttribute('data-walk')){close();setWalkScene(true)}
 });
 desk.addEventListener('click',async e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   const d=b.dataset;
   if(d.desk)open(d.desk);
   else if(d.lookup!==undefined)find(true);
   else if(d.cancelFind!==undefined)find(false);
   else if(d.resetSearch!==undefined){search.value='';search.oninput();search.focus()}
   else if(d.pointKey)open(tab,d.pointKey);
   else if(d.pickMap!==undefined)mapPicker();
   else if(d.scene!==undefined)showScene();
   else if(d.sources!==undefined)openPage('文献出处',`<p>${esc(point.evidence||point.source||'')}</p>${renderPointEvidenceCards(point)}`);
   else if(d.more!==undefined)more();
   else if(d.guest!==undefined){
     if(window.tuhuiAccount.signedIn())$('[data-account]').click();
     else openPage('游客模式','<p>可以直接投稿。回到这台设备的同一浏览器，在“我的”查看投稿、徽章和新留言。需要在其他设备查看时，请先在这里登录邮箱。</p>');
   }
   else if(d.slot!==undefined)loadPhoto(Number(d.slot));
   else if(d.erase!==undefined)setPhoto(Number(d.erase),null);
   else if(d.go==='preview')preview();
   else if(d.switchFeed!==undefined||d.reload!==undefined)open('public',d.reload!==undefined&&!allPublic?point.id:'');
   else if(d.publicLike){await setPublicMemoryLike(b);syncLikes();if(b.isConnected&&b.closest('article').querySelector('[data-like-status]').textContent==='正在保存…')b.closest('article').querySelector('[data-like-status]').textContent=''}
   else if(d.post){
     await openPublicMemoryPanel(null,b,d.post);
     if(d.comments!==undefined)$('#publicMemoryPanel .memory-comments')?.scrollIntoView({block:'start'});
   }
   else if(d.mapCover!==undefined)openPage('成都府图',`<img alt="成都府图" src="${new URL('media/optimized/chengdu-map-original.webp',STATIC_ASSET_BASE)}">`);
   else if(b.matches('.ask-prompt')){
     $('#aiQuestionInput').value=b.textContent.trim();
     $('#aiAskForm').requestSubmit();
   }
 });
 window.tuhuiDesk={open,syncLikes,returnToEditor,warmAlbum};
 window.addEventListener('tuhui:identity',identity);
 window.addEventListener('tuhui:account-changed',()=>{
   warmedCovers.clear();warming=null;
   identity();editing=null;
   if(!window.tuhuiAccount.signedIn()){
     drafts.forEach(d=>d.photos.forEach(url=>URL.revokeObjectURL(url)));
     drafts.clear();
   }
   pane.replaceChildren();startChat();
   if(tab!=='mine')open(tab,tab==='public'&&allPublic?'':point.id);
 });
 document.body.classList.add('rail-layout','focus-layout','arriving');
 document.body.classList.remove('desk-loading');
 identity();
 const initial=location.hash.slice(1);
 open(['public','ask','mine'].includes(initial)?initial:'write');
 if(initial==='map')mapPicker();
 if(initial==='project')setProjectDrawer(true);
}
