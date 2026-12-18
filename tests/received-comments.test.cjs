// Test the cloud entry with the same collection names, operators and identity paths as production.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const post=(id,userId,extras={})=>({_id:id,userId,status:'approved',consentToPublish:true,rightsConfirmed:true,pointName:'同一点位',...extras});
const posts=[post('a','reader'), post('b','old-browser'),post('other','other'),post('hidden','reader',{rightsConfirmed:false}),post('pending','reader',{status:'pending'})];
const comment=(n,memoryId,userId='visitor',status='approved')=>({_id:`${1700000000000+n}-${'f'.repeat(32)}`,memoryId,userId,status,nickname:'读者',text:'留言'+n,createdAt:n});
const comments=[...Array.from({length:21},(_,i)=>comment(i,'a')),comment(21,'b'),comment(22,'other'),comment(23,'a','reader'),comment(24,'a','old-browser'),comment(25,'a','visitor','deleted'),comment(26,'a','visitor','pending'),comment(27,'hidden')];
let broken=false;
const op=fn=>input=>x=>fn(input,x);
const cmd={in:op((ids,x)=>ids.includes(x)),nin:op((ids,x)=>!ids.includes(x)),lt:op((a,b)=>b<a),gt:op((a,b)=>b>a),aggregate:{sum:n=>n}};
const matches=(r,q)=>Object.entries(q).every(([k,v])=>typeof v==='function'?v(r[k]):r[k]===v);
const db={command:cmd,collection(name){
  const data={memoryComments:comments,contributions:posts,memoryAccountLinks:[{targetUid:'reader',sourceUid:'old-browser'}]}[name];
  return {doc:id=>({get:async()=>({data:data.filter(r=>r._id===id)})}),
    where:q=>{let rows=data.filter(r=>matches(r,q));return {orderBy(k,dir){rows.sort((a,b)=>a[k].localeCompare(b[k])*(dir==='desc'?-1:1));return this;},limit(n){rows=rows.slice(0,n);return this;},field(){return this;},update:async v=>{rows.forEach(r=>Object.assign(r,v));return {updated:rows.length};},count:async()=>({total:rows.length}),get:async()=>({data:rows})};},
    aggregate:()=>{let rows;return {match(q){rows=data.filter(r=>matches(r,q));return this;},group(g){assert.equal(g._id,'$memoryId');const counts={};for(const r of rows)counts[r.memoryId]=(counts[r.memoryId]||0)+1;rows=Object.entries(counts).map(([_id,count])=>({_id,count}));return this;},limit(n){rows=rows.slice(0,n);return this;},end:async()=>broken?{}:{data:rows}};}
  };
}};
const mod={exports:{},console:{warn(){},error(){}},require:n=>n.includes('node-sdk')?{init:()=>({auth:()=>({getUserInfo:()=>({uid:'reader'})}),database:()=>db})}:{decorate:()=>({numbers:{},badges:{}})}};
vm.runInNewContext(fs.readFileSync('cloud-functions/getMyContributions/index.js','utf8'),mod);
(async()=>{
  const call=mod.exports.main;
  assert.equal((await call({})).receivedCounts,undefined);
  const summary=await call({includeReceivedCounts:true});
  assert.deepEqual({...summary.receivedCounts},{a:21,b:1});
  const list=(id,cursor='')=>call({view:'receivedComments',memoryId:id,cursor});
  for(const id of ['other','hidden','pending','missing'])assert.equal((await list(id)).ok,false);
  const first=await list('a'),next=await list('a',first.nextCursor);
  assert.equal(first.items.length,20);assert.equal(first.items[0].text,'留言20');assert.equal(next.items.length,1);assert.equal(next.nextCursor,null);
  assert.deepEqual(Object.keys(first.items[0]).sort(),['createdAt','id','nickname','text']);assert.equal((await list('b')).items.length,1);
  assert.equal((await list('a','bad')).ok,false);
  // The caller can see their own or linked browser's published replies, including on another person's post.
  posts.find(p=>p._id==='other').originalContent='另一人的公开原帖';
  posts.find(p=>p._id==='hidden').originalContent='不应返回的非公开正文';
  comments.push(comment(28,'hidden','reader'),comment(29,'gone','reader'),comment(30,'other','reader','deleted'),
    comment(31,'other','reader','pending'),...Array.from({length:20},(_,i)=>comment(40+i,'other','reader')));
  const sent=await call({includeSentCount:true});assert.equal(sent.sentCount,24);
  const s1=await call({view:'sentComments',userId:'visitor'}),s2=await call({view:'sentComments',cursor:s1.nextCursor});
  assert.equal(s1.items.length,20);assert.equal(s2.items.length,4);assert.equal(s2.nextCursor,null);
  assert(s1.items.every(c=>c.memoryId==='other'&&c.excerpt==='另一人的公开原帖'));assert.equal(s1.items[0].text,'留言59');
  assert(s2.items.some(c=>c.text==='留言24'));
  for(const n of [28,29])assert.equal(s2.items.find(c=>c.text==='留言'+n).memoryId,undefined);
  assert(!JSON.stringify(s2.items).includes('不应返回'));
  assert.equal((await call({view:'sentComments',cursor:{}})).ok,false);
  const reply=(n,extra={})=>({...comment(n,'a'),replyToId:comments[24]._id,replyToUserId:'old-browser',replyRead:false,...extra});
  const other=reply(64,{replyToUserId:'another'});
  comments.push(reply(60),reply(61,{userId:'reader'}),reply(62,{memoryId:'hidden'}),reply(63,{status:'deleted'}),other);
  const summary2=await call({includeReplies:true,includeReceivedCounts:true});
  assert.equal(summary2.replyCount,1);assert.equal(summary2.unreadReplies,1);
  assert.equal((await call({view:'unreadReplies'})).unreadReplies,1);
  const inbox=await call({view:'replies',userId:'another'});
  assert.equal(inbox.items.length,1);assert.equal(inbox.items[0].excerpt,'留言24');
  assert.equal(inbox.items[0].unread,true);assert(!JSON.stringify(inbox).includes('old-browser'));
  assert.equal((await call({view:'readReplies',ids:[{}]})).ok,false);
  assert((await call({view:'readReplies',ids:[inbox.items[0].id,other._id]})).ok);
  assert.equal(other.replyRead,false);assert.equal((await call({includeReplies:true})).unreadReplies,0);
  comments[24].status='deleted';
  assert.equal((await call({view:'replies'})).items[0].excerpt,'');
  comments.push(...Array.from({length:51},(_,i)=>reply(100+i)));
  assert.equal((await call({includeReplies:true,includeReceivedCounts:true})).unreadReplies,51);
  const firstReplies=await call({view:'replies'});
  assert.equal(firstReplies.items.length,20);assert(firstReplies.nextCursor);
  assert.equal((await call({view:'replies',cursor:firstReplies.nextCursor})).items[0].text,'留言130');
  const notifications=()=>call({view:'unreadReplies'});
  assert.deepEqual({...((await notifications()).unreadReceived)},{});
  const direct=(...args)=>({...comment(...args),postRead:false});
  const fresh=Array.from({length:21},(_,i)=>direct(200+i,'a')), linked=direct(230,'b'), foreign=direct(231,'other');
  comments.push(...fresh,linked,foreign,direct(232,'hidden'),direct(233,'pending'),direct(234,'a','reader'),
    direct(235,'a','old-browser'),direct(236,'a','visitor','deleted'),direct(237,'a','visitor','pending'));
  const initial=await call({includeReplies:true});
  assert.deepEqual({...initial.unreadReceived},{a:21,b:1});
  assert.equal(initial.unreadReplies,51);
  const refresh=await notifications();
  assert.deepEqual({...refresh.unreadReceived},{a:21,b:1});
  assert.equal(refresh.unreadReplies,51);assert.equal(refresh.items,undefined);
  const mark=(memoryId,ids)=>call({view:'readReceived',memoryId,ids,userId:'other'});
  for(const ids of [[],[{}],fresh.map(c=>c._id)])assert.equal((await mark('a',ids)).ok,false);
  for(const id of ['hidden','pending','other'])assert.equal((await mark(id,[foreign._id])).ok,false);
  const ids=(await list('a')).items.map(c=>{assert(c.unread);return c.id;});
  assert((await mark('a',ids)).ok);assert((await mark('a',ids)).ok);
  assert.deepEqual({...((await notifications()).unreadReceived)},{a:1,b:1});
  assert((await mark('a',[fresh[0]._id,foreign._id,linked._id])).ok);
  assert.equal(foreign.postRead,false);assert.equal(linked.postRead,false);
  assert((await mark('b',[linked._id])).ok);
  assert.deepEqual({...((await notifications()).unreadReceived)},{});
  assert.equal((await notifications()).unreadReplies,51);
  // Returning to the site after approval must work even when no one has commented.
  assert.deepEqual(Array.from((await notifications()).unreadApprovals),[]);
  posts[0].humanReviewedAt=new Date('2026-12-18T11:55:00Z');
  const recent=new Date('2026-12-18T12:30:00Z');
  for(const p of posts.slice(1))p.humanReviewedAt=recent;
  const approvals=async()=>Array.from((await notifications()).unreadApprovals);
  assert.deepEqual(await approvals(),['b']);
  assert.deepEqual(Array.from((await call({includeReplies:true})).unreadApprovals),['b']);
  assert.deepEqual(await approvals(),['b']);
  const read=ids=>call({view:'readApprovals',ids,userId:'other'});
  for(const invalid of [[],[{}],['a'],['other'],['hidden'],['pending'],['b','other'],['b','b'],['missing']])
    assert.equal((await read(invalid)).ok,false);
  assert(!posts.some(p=>p.approvalRead));
  posts[0].humanReviewedAt=recent;
  assert((await read(['b'])).ok);
  assert((await read(['b'])).ok);
  assert.deepEqual(await approvals(),['a']);
  assert.equal((await notifications()).unreadReplies,51);
  assert((await read(['a'])).ok);
  assert.deepEqual(await approvals(),[]);
  console.log('PASS: first approval, linked browser, read isolation, later approvals, retries, old/hidden/foreign posts.');
  console.log('PASS: only new direct comments alert the owner. Page reads are isolated by post and account.');
  console.log('PASS: linked reply inbox, hidden posts, self-replies, cross-user read isolation, pagination and unread counts.');
  broken=true;const partial=await call({includeReceivedCounts:true});assert(partial.ok&&partial.items.length===4&&partial.receivedCounts===null);
  console.log('PASS: received counts and pages, linked owners, identity and visibility, failure independent from posts.');
})().catch(e=>{console.error(e);process.exitCode=1;});
