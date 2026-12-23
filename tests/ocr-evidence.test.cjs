const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('cloud-functions/askEvidenceQuestion/index.js', 'utf8');
function harness(records, cache = [], guides = [], answer) {
  let modelPayload;
  const db = {command:{inc:n=>n},serverDate:()=>new Date(),collection(name){
    let skip=0,limit=1000,id;
    return {orderBy(){return this},skip(n){skip=n;return this},limit(n){limit=n;return this},where(){return this},doc(v){id=v;return this},
      async get(){return {data:name==='source_fragments'?records.slice(skip,skip+limit):cache.filter(x=>!id||x._id===id)}},async set(){},async update(){}};
  }};
  const ctx = {exports:{},console,Date,require:name=>name==='./guides.json'?guides:name==='./focus'?require('../cloud-functions/askEvidenceQuestion/focus'):name==='crypto'?require(name):name==='@cloudbase/node-sdk'?{init:()=>({database:()=>db})}:{PROVIDER_CONFIG:{modelId:'test'},callModel:async messages=>{modelPayload=JSON.parse(messages[1].content);if(answer)return {content:JSON.stringify(answer)};throw new Error('MODEL_BUSY')}}};
  vm.runInNewContext(source,ctx);return {ctx,main:ctx.exports.main,getPayload:()=>modelPayload};
}
(async()=>{
  // 单个点位的其他主题再高频，也不能漏掉正文直接回答问题的短摘要。
  const goats = harness([
    ...Array.from({length:9},(_,i)=>({fragment_id:'history'+i,record_type:'ocr_chunk',excerpt:'青羊宫二仙庵花会。'.repeat(58)})),
    {point_id:'qingyanggong',fragment_id:'goats',source_title:'《成都街巷志》',pdf_page_start:530,normalized_summary:'单角铜羊1723年获赠，双角铜羊1829年在成都铸造。'}
  ]);
  const goatAnswer=await goats.main({question:'青羊宫的两只铜羊分别是什么时候来的？'});
  assert.match(goatAnswer.answer,/^结论\n.*1723年.*1829年/);
  assert.equal(goats.getPayload().evidence_records_json[0].fragmentId,'goats');
  const records=Array.from({length:1001},(_,i)=>({_id:`other${i}`,fragment_id:`other${i}`,normalized_summary:'不相关材料'}));
  const bridge = harness([
    {point_id:'jiuyanqiao',fragment_id:'jiuyanqiao_jiexiang_p126_01',source_title:'《成都街巷志》',pdf_page_start:126,normalized_summary:'书中记1593年开始建桥，九洞，天启年间改名锁江桥。'},
    {point_id:'jiuyanqiao',fragment_id:'jiuyanqiao_tonglan_p33_01',source_title:'《成都通览》',pdf_page_start:33,normalized_summary:'九洞石拱桥，把乾隆五十三年列为改名时间。'}
  ]);
  const names = await bridge.main({question:'九眼桥的名字是怎么来的？'});
  assert.match(names.answer,/九个桥洞.*1593年.*天启年间改名.*乾隆五十三年/);
  assert.equal(names.evidenceCount,2);
  assert.equal(bridge.getPayload(),undefined);
  for (const question of ['九眼桥的名字和长度是什么？','《成都通览》中九眼桥的名字是怎么来的？','新九眼桥的由来']) {
    assert.ok(!(await bridge.ctx.retrieveEvidence(question,'')).reviewed);
  }
  const ocr={_id:'ocr_test',fragment_id:'ocr_test',record_type:'ocr_chunk',source_title:'《成都街巷志》',source_edition:'2010年版',section:'支矶石街',source_sha256:'v1',source_line_start:101,source_line_end:109,excerpt:'支矶石街的名称来自支矶石。',verification_status:'OCR待核，未逐页校勘',evidence_level:'C'};
  records.push(ocr);
  const points=require('../points.json');
  const guides=require('../cloud-functions/askEvidenceQuestion/guides.json');
  assert.equal(guides.length,points.length);
  const origins=harness([],[],guides);
  for (const [question,expected] of [
    ['九里堤为什么叫九里堤？','九里堤因堤长约九里而得名。'],
    ['华西坝的名字是怎么来的？','华西坝因华西协合大学在此兴建校舍而得名。'],
    ['为什么叫沙河铺？','沙河铺因沙河流经其地得名。']
  ]) {
    const reply=await origins.main({question});
    assert.equal(reply.answer.split('\n')[1],expected);
    assert.equal(reply.evidenceSources[0].sourceType,'point-guide');
  }
  for(const q of ['九里堤由谁修建，为什么叫九里堤？','《成都通览》里九里堤为什么叫九里堤？','五块石怎么得名的？'])
    assert.equal((await origins.ctx.retrieveEvidence(q,'')).reviewed,undefined);
  assert.equal(origins.getPayload(),undefined);
  const bells=[{fragment_id:'bell',point_id:'huaxiba',source_title:'《成都街巷志》',pdf_page_start:1,normalized_summary:'华西坝钟楼的大钟于1924年铸造。'}];
  const when={question:'华西坝钟楼是哪一年建好的？',pointId:'jiuyanqiao'};
  for(const answer of [null,
    {decision:'supported',conclusion:'1924年铸造了大钟。',evidence_basis:[{fragmentId:'bell'}]},
    {decision:'supported',conclusion:'钟楼于1910年建成。',evidence_basis:[{fragmentId:'guide_huaxiba'}]},
    {decision:'supported',conclusion:'钟楼于1932年建成。',evidence_basis:[{fragmentId:'guide_huaxiba'}]},
    {decision:'supported',conclusion:'钟楼于1910年建成。',evidence_basis:[{fragmentId:'fake'}]}]){
    const result=await harness(bells,[],guides,answer).main(when);
    assert.equal(result.route,'evidence-summary');
    assert.match(result.answer,/1926年钟楼落成/);
    assert(!result.answer.includes('1924'));
    assert.deepEqual(Array.from(result.evidenceIds),['guide_huaxiba']);
  }
  const ready=harness(bells,[],guides,{decision:'supported',conclusion:'华西坝钟楼于1926年落成。',evidence_basis:[null,{fragmentId:'guide_huaxiba'}]});
  const live=await ready.main(when);
  assert.equal(live.route,'realtime-model');
  assert.deepEqual(Array.from(live.evidenceIds),['guide_huaxiba']);
  const double=await ready.ctx.retrieveEvidence('安顺桥与九眼桥的区别是什么？','mancheng');
  assert(double.evidence.some(r=>r.pointId==='anshunqiao') && double.evidence.some(r=>r.pointId==='jiuyanqiao'));
  assert.equal(ready.ctx.inferPointId('人民公园以前叫什么？','jiuyanqiao'),'');
  assert.equal(ready.ctx.inferPointId('为什么人民公园以前叫这个名字？','jiuyanqiao'),'');
  assert.equal((await ready.ctx.retrieveEvidence('《成都街巷志》里华西坝钟楼的记载','')).evidence.length,1);
  assert.equal((await ready.ctx.retrieveEvidence('《未收录书名》里华西坝钟楼的记载','')).evidence.length,0);
  assert.equal(points.length,29);
  const map=harness(points.map(p=>({...ocr,fragment_id:p.id,_id:p.id,section:'',excerpt:p.nameModern})));
  for(const point of points){
    const result=await map.ctx.retrieveEvidence('介绍一下这里的历史',point.id);
    assert.equal(result.pointId,point.id);
    assert.equal(result.evidence[0]?.fragmentId,point.id);
  }
  assert.equal(map.ctx.inferPointId('大慈寺的由来','wuhouci'),'dacisi');
  const h=harness(records);const r=await h.main({question:'支矶石街的名称由来',pointId:'wuhouci'});
  assert.equal(r.ok,true);assert.ok(r.evidenceIds.includes('ocr_test'),'records after page one are searched');
  assert.match(r.answer,/OCR原文件第101—109行/);assert.doesNotMatch(JSON.stringify(r),/待核|已复核|已核验/);assert.doesNotMatch(r.answer,/PDF第101/);
  assert.match(r.evidenceSources[0].quote,/支矶石街的名称来自支矶石/);
  assert.ok(h.getPayload().evidence_records_json.some(x=>x.evidenceText.includes('来自支矶石')));
  const revision=(await h.ctx.loadCorpus()).revision;
  assert.notEqual(revision,(await harness([...records,{...ocr,_id:'new',source_sha256:'v2'}]).ctx.loadCorpus()).revision);
  const stale={_id:h.ctx.cacheId('wuhouci',h.ctx.normalizeQuestion('支矶石街的名称由来'),revision),answer:'旧无证据答案',corpusRevision:'old',questionTokens:h.ctx.buildTokens('支矶石街的名称由来')};
  assert.equal(await harness(records,[stale]).ctx.findCachedAnswer('wuhouci',h.ctx.normalizeQuestion('支矶石街的名称由来'),revision),null);
  assert.equal((await h.main({question:'火星天气预报'})).route,'out-of-scope');
  const newBook = {...ocr,_id:'photo_book',fragment_id:'photo_book',source_title:'《成都百年影像》',source_edition:'扫描本',pdf_page_start:11,pdf_page_end:11,pdf_side:'right',section:'引言',excerpt:'成都百年影像中记载大慈寺的照片。'};
  const fresh = harness([ocr,newBook]);
  const result = await fresh.ctx.retrieveEvidence('《成都百年影像》中大慈寺有什么记载？','wuhouci');
  assert.deepEqual(Array.from(result.evidence,x=>x.fragmentId),['photo_book']);
  assert.equal(result.evidence[0].page,'PDF第11页（右页）');
  assert.ok(!result.tokens.includes('成都百年影像'));
  // 全库入口传空地点：仍能跨分页找到六个重点地点之外的OCR材料。
  const allPoints = await h.ctx.retrieveEvidence('支矶石街的名称由来','');
  assert.ok(allPoints.evidence.some(item=>item.fragmentId==='ocr_test'));
  assert.notEqual(allPoints.pointId,'wuhouci');
  const allBooks = await fresh.ctx.retrieveEvidence('大慈寺有什么记载？','');
  assert.ok(allBooks.evidence.some(item=>item.fragmentId==='photo_book'));
  const wrongBookCache={answer:'另一本书的回答',corpusRevision:result.revision,sourceScope:'成都街巷志',questionTokens:Array.from(result.tokens)};
  assert.equal(await harness([ocr,newBook],[wrongBookCache]).ctx.findCachedAnswer('', 'different-normalized-question', result.revision, result.sourceScope),null);

  const similar={...wrongBookCache,sourceScope:result.sourceScope,corpusRevision:result.revision,questionNormalized:'大慈寺得名'};
  assert.equal(await harness([ocr,newBook],[similar]).ctx.findCachedAnswer('dacisi','大慈寺哪年建成',result.revision,result.sourceScope),null);
  // 生成文本不能篡改来源页码、等级或OCR状态。
  const sourceRecord=result.evidence[0];
  const formatted=fresh.ctx.evidenceLines({evidence_basis:[{fragmentId:'photo_book',title:'虚构书名',page:'PDF第999页',grade:'A',statement:'可核对的转述'}]},[sourceRecord]);
  assert.match(formatted,/PDF第11页（右页）/);assert.match(formatted,/证据 C/);assert.doesNotMatch(formatted,/虚构|999|证据 A/);
  const excerpt=fresh.ctx.evidenceExcerpt({...sourceRecord,evidenceText:'前'.repeat(300)+'三走三擦'+'后'.repeat(300)},['三走三擦']);
  assert.match(excerpt,/三走三擦/);assert.ok(excerpt.length<260);
  console.log('PASS: pagination, all-book retrieval, OCR excerpt and honest citation, corpus cache invalidation, unrelated questions');
})().catch(e=>{console.error(e);process.exitCode=1});
