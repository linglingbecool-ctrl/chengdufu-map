const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ui = fs.readFileSync('ai-guide.js', 'utf8');
const start = ui.indexOf('  function escapeHtml(');
const end = ui.indexOf('  // 消息区域', start);
const ctx = {window:{},sourceEvidenceQueues:new Map(),activePointId:'jiuyanqiao'};
vm.runInNewContext(ui.slice(start,end),ctx);
const oldAnswer = '结论\n印经时刷墨为“走”，压擦为“擦”。\n\n文献依据\n1｜《成都百年影像》（扫描本）｜PDF第67页（右页）\n长篇原文不应重复展开。\n证据 C · OCR待核\n\n证据等级\nOCR待核\n\n证据边界\n额外解释\n\nOCR来源定位（转录待核）\n内部记录';
const sources = [{title:'《成都百年影像》（扫描本）',page:'PDF第67页（右页）',sourceType:'user-provided-ocr',quote:'印经时刷墨为走，压擦为擦。'}];
const rendered = ctx.renderAnswer(oldAnswer,sources);
assert.match(rendered,/印经时刷墨/);
assert.match(rendered,/<small[^>]*>参考《成都百年影像》 · PDF第67页（右页）<br>“印经时刷墨为走，压擦为擦。”<\/small>/);
assert.doesNotMatch(ctx.renderAnswer(oldAnswer),/长篇原文|“印经时刷墨为走/);
assert.doesNotMatch(rendered,/OCR|证据等级|证据边界|证据 C|长篇原文|内部记录/);
assert.equal((rendered.match(/<p /g)||[]).length,1);
const missing = ctx.renderAnswer('结论\n地名相关记录。\n文献依据\n1｜《成都街巷志》｜支机石街 · OCR原文件第4644—4659行\n转录待核\n2｜《成都街巷志》｜其他章节 · OCR原文件第9000—9020行\n转录待核');
assert.doesNotMatch(missing,/待核|已复核|已核验/);
assert.match(missing,/参考《成都街巷志》/);
assert.doesNotMatch(missing,/4644|4659|9000|OCR|PDF/);
assert.equal((missing.match(/《成都街巷志》/g)||[]).length,1);
assert.match(ctx.renderAnswer('<img src=x onerror=alert(1)>'),/&lt;img/);
assert.doesNotMatch(ctx.renderAnswer('<img src=x onerror=alert(1)>'),/<img/);
const notice=ctx.renderAnswer(oldAnswer,sources,'本次响应较慢，请稍后重试。');
assert.match(notice,/本次响应较慢/);assert.doesNotMatch(notice.match(/<p[^>]*>.*?<\/p>/)[0],/印经时刷墨/);
console.log('PASS: single paragraph, concise sources, legacy cache, unknown page honesty, deduplication and escaping');

vm.runInNewContext(fs.readFileSync('evidence-data.js','utf8'),ctx);
for(const n of [33,37,39,40]){
  const html=ctx.renderAnswer(`结论\n参考记载。\n文献依据\n1｜《成都通览》｜PDF第${n}页`);
  assert.ok(html.includes(`href="./evidence-pages/tonglan-p${n}.jpg"`));
  assert.ok(fs.existsSync(`evidence-pages/tonglan-p${n}.jpg`));
}
assert.doesNotMatch(ctx.renderAnswer('结论\n参考记载。\n文献依据\n1｜《成都通览》｜PDF第38页'),/href=/);
