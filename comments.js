/* Comments publish on submission; only authenticated librarians can delete them. */
(()=>{
  "use strict";
  const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date=x=>new Date(x).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false});
  function threads(items){
    const groups=new Map();
    for(const c of items){
      const id=c.threadId||c.id;
      if(!groups.has(id))groups.set(id,{id,replies:[]});
      const group=groups.get(id);
      if(c.threadId)group.replies.push(c);else group.root=c;
    }
    return [...groups.values()];
  }
  function commentHtml(c,post=""){
    const target=c.replyToId?`<span class="comment-address"> 回复 ${esc(c.replyToName||"已删除的评论")}</span>`:"";
    const action=post?`data-sent-post="${esc(post)}" data-focus-comment="${esc(c.id)}" data-compose-reply`:"data-reply";
    return `<article class="memory-comment" data-comment-id="${esc(c.id)}" tabindex="-1">
      <header><strong>${esc(c.nickname)}${target}</strong><time title="${esc(date(c.createdAt))}">${esc(new Date(c.createdAt).toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai"}))}</time></header>
      <p>${esc(c.text)}</p><button type="button" class="comment-reply" ${action} aria-label="回复 ${esc(c.nickname)}">回复</button>
    </article>`;
  }
  let epoch=0;
  window.addEventListener("tuhui:account-changed",()=>{epoch++;document.querySelectorAll(".memory-comments form").forEach(f=>f.reset());});
  async function call(app,data){
    if(!app?.callFunction)throw Error("网站尚未连接，请稍后重试。");
    const response=await app.callFunction({name:"memoryComments",data,parse:true});
    // Web SDK v3 may return a function's error envelope directly; v2 wraps it.
    let result=response?.result??response;if(typeof result==="string")result=JSON.parse(result);
    if(!result?.ok)throw Error(result?.message||"评论服务暂不可用，请稍后重试。");
    return result;
  }
  function markup(id){
    const prefix=`comment-${id}`;
    return `<section class="memory-comments" data-comment-memory="${esc(id)}" aria-label="这篇记忆的评论">
      <div class="memory-comments__heading"><h3 tabindex="-1">评论<span data-comments-count></span></h3><button type="button" data-comments-refresh>刷新</button></div>
      <form class="memory-comment-form" aria-label="发表评论">
        <div class="comment-target" hidden><strong></strong><button type="button" data-cancel-reply>取消回复</button></div>
        <textarea name="text" rows="2" maxlength="500" required aria-label="评论内容，最多 500 字" placeholder="写评论，请勿留下电话或住址"></textarea>
        <details><summary>添加称呼（选填）</summary>
          <input id="${esc(prefix)}-name" name="nickname" maxlength="20" autocomplete="off" aria-label="公开称呼" placeholder="不填则显示“读者”">
        </details>
        <div class="memory-comment-actions">
          <label class="memory-comment-consent"><input type="checkbox" name="consent" required><span>同意公开评论及称呼</span></label>
          <button type="submit">发表</button>
        </div>
        <p data-comment-result role="status" aria-live="polite"></p>
      </form>
      <div data-comments-list></div><p data-comments-status role="status" aria-live="polite"></p>
      <button type="button" data-comments-more hidden>更多评论</button></section>`;
  }
  function mount(section,app,focusId="",compose=false){
    if(!section||section.dataset.mounted)return;
    section.dataset.mounted="true";
    const current=epoch,memoryId=section.dataset.commentMemory,alive=()=>current===epoch&&section.isConnected;
    const list=section.querySelector("[data-comments-list]"),status=section.querySelector("[data-comments-status]");
    const more=section.querySelector("[data-comments-more]"),refresh=section.querySelector("[data-comments-refresh]");
    const form=section.querySelector("form"),outcome=section.querySelector("[data-comment-result]");
    const target=form.querySelector(".comment-target"),submit=form.querySelector("[type=submit]");
    let cursor=null,loading=false,sending=false,request=null,items=[],reloadRequested=false,replyTo=null;
    const roots=new Map(),expanded=new Set(),older=new Map();
    const findCard=id=>Array.from(list.querySelectorAll("[data-comment-id]")).find(el=>el.dataset.commentId===id);
    function edit(c,focus=true){
      replyTo=c;
      const card=c&&findCard(c.id);
      if(card)card.append(form);else section.insertBefore(form,list);
      target.hidden=!c;
      target.querySelector("strong").textContent=c?"回复 "+c.nickname:"";
      submit.textContent=c?"发表回复":"发表";
      form.setAttribute("aria-label",c?"回复 "+c.nickname:"发表评论");
      form.elements.text.placeholder=c?"写下你的回复":"写评论，请勿留下电话或住址";
      if(focus){form.elements.text.focus({preventScroll:true});form.scrollIntoView({block:"center"});}
    }
    function render(){
      // Detach the single composer before replacing a thread so drafts survive refreshes.
      section.insertBefore(form,list);
      list.innerHTML=threads(items).map(({id,root,replies})=>{
        const open=expanded.has(id);
        const first=root||roots.get(id);
        const hasMore=older.has(id)?older.get(id):cursor&&id<cursor;
        const shown=open?replies.slice().reverse():replies.slice(0,1);
        return `<div class="comment-thread" data-thread="${esc(id)}">
          ${first?commentHtml(first):'<p class="comment-removed">原评论已删除</p>'}
          ${replies.length?`<div class="comment-replies">
            ${shown.map(c=>commentHtml(c)).join("")}
            ${open&&hasMore?`<button type="button" data-older>查看更早回复</button>`:""}
            ${replies.length>1||hasMore?`<button type="button" data-toggle-replies aria-expanded="${open}">${open?"收起回复":hasMore?"展开更多回复":"展开全部 "+replies.length+" 条回复"}</button>`:""}
          </div>`:""}</div>`;
      }).join("");
      if(replyTo)edit(replyTo,false);
      section.querySelector("[data-comments-count]").textContent=items.length&&!cursor?`（${items.length}）`:"";
      more.hidden=!cursor;
    }
    async function load(append=false,focus="",threadId=""){
      if(loading){if(!append)reloadRequested=true;return;}loading=true;more.disabled=refresh.disabled=true;status.textContent="正在读取评论…";
      try{
        const data={action:"list",memoryId,cursor:append?cursor||"":""};
        if(threadId){data.threadId=threadId;data.cursor=older.get(threadId)||"";}
        if(focus)data.focusId=focus;
        const result=await call(app,data);
        if(!alive())return;
        if(!Array.isArray(result.items))throw Error("评论列表读取失败。");
        if(!append){roots.clear();expanded.clear();older.clear();}
        if(threadId){older.set(threadId,result.nextCursor);expanded.add(threadId);}
        else cursor=result.nextCursor;
        for(const c of result.roots||[])roots.set(c.id,c);
        items=append?[...items,...result.items]:result.items;
        items=[...new Map(items.map(c=>[c.id,c])).values()];
        if(append||focus)items.sort((a,b)=>b.id.localeCompare(a.id));
        const selected=items.find(c=>c.id===focus);
        if(selected?.threadId)expanded.add(selected.threadId);
        if(replyTo)expanded.add(replyTo.threadId||replyTo.id);
        render();
        status.textContent=items.length?"":"暂无评论";
        if(focus){
          const card=findCard(focus);
          if(card&&compose&&focus===focusId){edit(selected);compose=false;}
          else if(card){card.focus({preventScroll:true});card.scrollIntoView({block:"center"});}
          else status.textContent="这条评论已不可用。";
        }
      }catch(e){if(alive())status.textContent=`${e.message} 请点「刷新」重试。`;}
      finally{loading=false;if(alive()){more.disabled=refresh.disabled=false;if(reloadRequested){reloadRequested=false;void load();}}}
    }
    refresh.onclick=()=>load();more.onclick=()=>load(true);
    target.querySelector("button").onclick=()=>{
      const button=findCard(replyTo?.id)?.querySelector("[data-reply]");
      edit(null,false);outcome.textContent="";
      (form.elements.text.value?form.elements.text:button||form.elements.text).focus();
    };
    list.onclick=event=>{
      const button=event.target.closest("button");
      if(!button||sending||loading||form.contains(button))return;
      const id=button.closest("[data-thread]")?.dataset.thread;
      if(button.hasAttribute("data-reply")){
        const commentId=button.closest("[data-comment-id]").dataset.commentId;
        const c=items.find(c=>c.id===commentId)||roots.get(commentId);
        if(c){outcome.textContent="";edit(c);}
      }else if(button.hasAttribute("data-older")||button.hasAttribute("data-toggle-replies")){
        if(button.hasAttribute("data-older")||(!expanded.has(id)&&!older.has(id)&&cursor&&id<cursor)){
          void load(true,"",id);return;
        }
        if(expanded.has(id))expanded.delete(id);else expanded.add(id);
        render();
        Array.from(list.querySelectorAll("[data-thread]")).find(el=>el.dataset.thread===id)?.querySelector("[data-toggle-replies]")?.focus();
      }
    };
    form.onreset=()=>{form.querySelector("details").open=false;edit(null,false);};
    form.onsubmit=async event=>{
      event.preventDefault();if(sending||!form.reportValidity())return;
      const body={memoryId,text:form.elements.text.value.trim(),nickname:form.elements.nickname.value.trim(),consent:form.elements.consent.checked};
      if(replyTo)body.replyToId=replyTo.id;
      if(!body.text){outcome.textContent="请先填写评论内容。";return;}
      const signature=JSON.stringify(body);
      if(request?.signature!==signature)request={signature,id:crypto.randomUUID()};
      sending=true;Array.from(form.elements).forEach(el=>el.disabled=true);outcome.textContent="正在提交，请稍候…";
      try{
        const result=await call(app,{action:"submit",...body,requestId:request.id});
        if(!alive())return;
        form.reset();request=null;outcome.textContent=result.message||"评论已发表。";
        await load(false,body.replyToId?result.id:"");
      }catch(e){if(alive())outcome.textContent=`${e.message} 文字已保留，重试不会重复提交。`;}
      finally{sending=false;if(alive())Array.from(form.elements).forEach(el=>el.disabled=false);}
    };
    void load(false,focusId);
  }
  function sentCommentHtml(c){
    const original=c.memoryId ? `<button class="memory-post-comment-link" type="button" data-sent-post="${esc(c.memoryId)}">查看原帖</button>` : "";
    return `<article class="my-footprint-card memory-comment"><header><strong>${esc(c.pointName||"原帖已不可用")}</strong><time>${esc(date(c.createdAt))}</time></header>
      <p>${esc(c.text)}</p>${original ? `<p class="my-sent-excerpt">原帖 · ${esc(c.excerpt||"影像记忆")}</p>${original}` : ""}</article>`;
  }
  function inboxHtml(c){
    return `<article class="my-footprint-card memory-comment">
      <header><strong>${esc(c.nickname)} 回复了你</strong><time>${esc(date(c.createdAt))}</time></header>
      <p>${esc(c.text)}</p><p class="my-sent-excerpt">${esc(c.pointName)} · ${c.excerpt?"我的留言「"+esc(c.excerpt)+"」":"原留言已删除"}</p>
      <button type="button" class="memory-post-comment-link" data-sent-post="${esc(c.memoryId)}" data-focus-comment="${esc(c.id)}">查看对话</button>
    </article>`;
  }
  function mountPersonal(section,app,onRead){
    const sent=section.hasAttribute("data-sent-comments"), replies=section.hasAttribute("data-my-replies"), current=epoch;
    const list=section.querySelector("[data-personal-list]"), more=section.querySelector("button"), status=section.querySelector("[role=status]");
    let loaded=false, busy=false, cursor="";
    async function personal(data){
      const response=await app.callFunction({name:"getMyContributions",data,parse:true});
      let result=response?.result??response;if(typeof result==="string")result=JSON.parse(result);
      if(!result?.ok)throw Error(result?.message||"留言暂时无法读取。");
      return result;
    }
    async function load(){
      if(busy)return;
      busy=true;more.disabled=true;status.textContent="正在读取留言…";
      try{
        const result=await personal({view:replies?"replies":sent?"sentComments":"receivedComments",memoryId:section.dataset.receivedFor,cursor});
        if(!Array.isArray(result.items))throw Error("留言暂时无法读取。");
        if(current!==epoch||!section.isConnected)return;
        if(!sent&&!replies&&!section.open)return;
        list.insertAdjacentHTML("beforeend",result.items.map(replies?inboxHtml:sent?sentCommentHtml:c=>commentHtml(c,section.dataset.receivedFor)).join(""));
        loaded=true;cursor=result.nextCursor||"";
        status.textContent=list.childElementCount||cursor?"":replies?"还没有人回复你的留言。":sent?"还没有发出留言。":"暂无留言";
        more.textContent=replies?"查看更多回复":"查看更多留言";more.hidden=!cursor;
        // Opening the profile alone doesn't read any post. Only acknowledge a
        // page that was actually rendered while its conversation was open.
        if(!sent&&(replies||section.open)&&!document.hidden&&!section.closest("[hidden]")){
          const ids=result.items.filter(c=>c.unread).map(c=>c.id);
          if(ids.length){
            const memoryId=section.dataset.receivedFor;
            try{
              await personal(replies?{view:"readReplies",ids}:{view:"readReceived",memoryId,ids});
              if(current===epoch)onRead?.(ids.length,memoryId);
            }
            catch{status.textContent="已读状态暂未保存，重新打开后会重试。";}
          }
        }
      }catch(e){
        if(current!==epoch||!section.isConnected)return;
        status.textContent=e.message||"留言暂时无法读取。";more.textContent="重试";more.hidden=false;
      }finally{busy=false;more.disabled=false;}
    }
    more.onclick=load;
    if(sent||replies)void load();else section.ontoggle=()=>{if(section.open&&!loaded)void load();};
  }
  function mountAdmin(section,app){
    if(!section||section.dataset.mounted)return;section.dataset.mounted="true";
    const list=section.querySelector("[data-comment-queue]"),status=section.querySelector("[data-comment-queue-status]");
    const filter=section.querySelector("[data-comment-filter]"),refresh=section.querySelector("[data-comment-queue-refresh]");
    let items=[],busy=false,loaded=false,currentFilter=filter.value;
    const render=(keepOpen=true)=>{
      const open=keepOpen?list.querySelector(".comment-point[open]")?.dataset.point:null;
      const groups=new Map();
      const byId=new Map(items.map(c=>[c.id,c]));
      for(const item of items){
        const name=item.pointName?.trim()||"未标注点位";
        if(!groups.has(name))groups.set(name,[]);
        groups.get(name).push(item);
      }
      list.innerHTML=Array.from(groups,([name,rows])=>`
        <details class="comment-point" name="comment-point" data-point="${esc(name)}"${name===open?" open":""}>
          <summary>${esc(name)}<span>${rows.length} 条</span></summary>
          ${threads(rows).map(({root,replies})=>`<div class="comment-review-thread">${[root,...replies.reverse()].filter(Boolean).map(c=>`<article class="comment-review-card${c.replyToId?" is-reply":""}" data-comment-id="${esc(c.id)}">
        <header><h3>${esc(c.pointName)}</h3><span>${esc({pending:"历史待公开",approved:c.parentPublic?"已公开":"原帖未公开",rejected:"历史未公开",deleted:"已删除"}[c.status]||c.status)}</span></header>
        <details><summary>查看原帖文字 · ${c.parentPublic?"当前公开":"当前未公开"}</summary><p>${esc(c.parentText)}</p><small>帖子编号：${esc(c.memoryId)}</small></details>
        <p class="comment-review-author">${esc(c.nickname)}${c.replyToId?" 回复 "+esc(byId.get(c.replyToId)?.nickname||"其他读者"):""} · ${esc(date(c.createdAt))}</p>
        ${byId.has(c.replyToId)?`<blockquote>${esc(byId.get(c.replyToId).text)}</blockquote>`:""}
        <p class="comment-review-text">${esc(c.text)}</p>
        ${c.status!=="deleted"?`<div class="review-actions"><button class="btn ghost" type="button" data-comment-delete>删除评论</button></div>`:""}
        ${c.deletedAt?`<p>删除时间：${esc(date(c.deletedAt))}</p>`:""}
        ${c.reviewedAt?`<p>历史处理时间：${esc(date(c.reviewedAt))}${c.note?` · ${esc(c.note)}`:""}</p>`:""}
        <p data-comment-review-result role="status" aria-live="polite"></p>
      </article>`).join("")}</div>`).join("")}
        </details>`).join("");
    };
    async function load(){
      if(busy)return;
      busy=true;filter.disabled=refresh.disabled=true;
      status.textContent="正在按点位整理评论…";
      try{
        const next=new Map(),seen=new Set();
        let cursor="";
        do{
          const result=await call(app,{action:"queue",status:filter.value,cursor});
          if(!Array.isArray(result.items))throw Error("评论列表读取失败。");
          for(const item of result.items)next.set(item.id,item);
          cursor=result.nextCursor;
          if(cursor&&seen.has(cursor))throw Error("评论分页异常。");
          seen.add(cursor);
        }while(cursor);
        items=[...next.values()];
        render(currentFilter===filter.value);
        currentFilter=filter.value;loaded=true;
        status.textContent=items.length?`${list.childElementCount} 个点位，共 ${items.length} 条评论`:"当前分类暂无评论。";
      }catch(e){
        filter.value=currentFilter;
        status.textContent=e.message+(loaded?" 已保留上次列表。":" 请刷新重试。");
      }finally{busy=false;filter.disabled=refresh.disabled=false;}
    }
    list.addEventListener("click",async event=>{
      const button=event.target.closest("[data-comment-delete]");if(!button||busy)return;
      const card=button.closest("[data-comment-id]"),item=items.find(c=>c.id===card.dataset.commentId);
      if(!item||!window.confirm("确认删除这条评论？删除后公众不可见，馆员仍可查看记录。"))return;
      busy=true;filter.disabled=refresh.disabled=true;
      list.querySelectorAll("button").forEach(b=>b.disabled=true);
      const result=card.querySelector("[data-comment-review-result]");result.textContent="正在删除评论…";
      try{
        await call(app,{action:"delete",id:item.id,expectedStatus:item.status});
        item.status="deleted";item.deletedAt=Date.now();
        if(!["all","deleted"].includes(filter.value))items=items.filter(c=>c.id!==item.id);
        render();status.textContent="评论已删除，公众不再可见，后台记录保留。";
        (list.querySelector(".comment-point[open]>summary")||refresh).focus({preventScroll:true});
      }catch(e){result.textContent=e.message+"；可重试或刷新。";}
      finally{
        busy=false;filter.disabled=refresh.disabled=false;
        list.querySelectorAll("[data-comment-delete]").forEach(b=>b.disabled=false);
      }
    });
    refresh.onclick=filter.onchange=load;
    section.addEventListener("toggle",()=>{if(section.open&&!loaded)void load();});
    if(section.open)void load();
  }
  window.tuhuiComments={markup,mount,mountAdmin,mountPersonal};
})();
