// Shared by the browser and the cloud function. No configuration or private data.
const TuhuiQuestion = (() => {
const POINT_ALIASES = Object.freeze({
  jiuyanqiao: ["九眼桥", "九贤桥", "洪济桥", "宏济桥", "锁江桥"],
  wuhouci: ["武侯祠", "昭烈陵", "汉昭烈庙", "诸葛亮", "攻心联"],
  wenshuyuan: ["文殊院", "头福街", "文殊院街"],
  qingyanggong: ["青羊宫", "青羊观", "青羊肆", "二仙庵", "花会", "铜羊"],
  mancheng: ["满城", "少城", "内城", "宽窄巷子", "宽巷子", "窄巷子", "井巷子"],
  hongpailou: ["红牌楼", "红牌楼北街", "永丰场"],
  sichuandaxue: ["四川大学", "川大", "望江校区"],
  huaxiba: ["华西坝", "华西校区", "华西协合大学", "华西医科大学"],
  jiulidi: ["九里堤"],
  zhaojuesi: ["昭觉寺"],
  tianhuizhen: ["天回镇"],
  shahepu: ["沙河铺"],
  damianpu: ["大面铺"],
  simaqiao: ["驷马桥"],
  tianyashi: ["天涯石"],
  huayangxian: ["华阳县治所", "华阳县", "正府街"],
  wannianchang: ["万年场"],
  chengdufuwenmiao: ["成都府文庙", "成都文庙", "文翁路"],
  anshunqiao: ["安顺桥", "安顺廊桥"],
  wanliqiao: ["万里桥"],
  huanhuaxi: ["浣花溪"],
  dufucaotang: ["杜甫草堂", "少陵草堂", "浣花草堂"],
  wangjianglou: ["望江楼公园", "望江楼", "薛涛井"],
  zongduyamen: ["总督衙门", "督院街", "四川总督署"],
  dongjiaochang: ["东教场", "东较场"],
  beijiaochang: ["北教场", "北较场"],
  zhijishi: ["知机石", "支矶石", "支机石", "支機石", "支几石"],
  dacisi: ["大慈寺"],
  wukuaishi: ["五块石", "五塊石"]
});

// Match longer names first. 川大华西校区 denotes one campus, not a comparison.
const names = Object.entries(POINT_ALIASES).flatMap(([id, aliases]) => aliases.map(name => ({id, name})))
  .sort((a,b) => b.name.length - a.name.length);
function placesIn(question) {
  let text = question.replace(/《[^》]+》/g, "").replace(/(?:四川大学|川大)华西校区/g, "华西校区");
  const hits = [];
  for (const {id,name} of names) {
    const at = text.indexOf(name);
    if (at < 0) continue;
    hits.push({id,at});
    text = text.replaceAll(name, " ".repeat(name.length));
  }
  return [...new Set(hits.sort((a,b) => a.at-b.at).map(x=>x.id))];
}

// Do not silently turn an unlisted place or a book-wide query into a
// question about the currently selected marker.
function refersToSelection(question) {
  if (/^(?:请问|那么|那)?(?:为什么|怎么|谁|何时|哪年|以前|最早)(?!这里|那里|它|这|那)[\u3400-\u9fff]{2,8}(?:公园|大学|寺庙|书院|小区|博物馆|广场|大街|巷子|车站)/.test(question)) return false;
  return /^(?:请问|请|介绍一下|介绍|讲讲|说说|那么|那|能否|可以)*(?:这里|那里|它|此处|该地|这一带|这个|这座|这条|原来|以前|最早|为什么|怎么|建于|何时|哪年|哪一年|谁|由谁|什么时|位于|在哪|什么时候|是|有多|始建|名字|古图上|历史|多长|多高|多宽|前身|旧桥|新桥|钟楼|城墙|上联|下联)/.test(question.trim());
}

// Match an event separately from its place. A year alone cannot distinguish
// building from demolition, or the casting of a bell from building its tower.
const events = [
  [/拆除|拆毁|拆掉|拆完|被拆|何时拆|哪年拆|什么时候拆/, /拆/],
  [/重建|复建|重修|改建|修缮|维修|补修|翻修/, /重建|复建|重修|改建|修缮|维修|补修|大修|翻修/],
  [/始建|建于|所建|修建|建造|建成|建好|建起|落成|建的|修的|谁建|谁修|动工|开工|兴建|修筑|成立|创办|建校|创建|开始建|年建|年修/, /始建|建于|建桥|建造|建成|建校|建置|建起|奠基|落成|修建|修筑|筑城|动工|开工|竣工|创办|成立|始修|开办|修桥|所筑|兴建|创建/],
  [/得名|名字.*来|名称.*来|为什么叫|为啥叫|因何而名/, /得名|命名|故名|故称|名由|名称来自|名源于|因此.{0,5}称|因.{0,18}[名称]|取自|源自|俗称|之称/],
  [/原名|旧名|曾用名|以前叫|原来叫|最早叫|改名|改称|旧称/, /古名|初名|原名|旧名|旧称|原称|曾名|曾称|总称|改称|改名|改为|改作|称为/],
  [/撰写|谁写|谁题|谁作|作者|谁.*写的/, /撰|写|题|作/],
  [/捐赠|赠给|赠送|谁送|谁.*赠|谁捐/, /赠|送|捐/],
  [/合并|并入|合校/, /合并|并入|合校|合组/],
  [/前身/, /前身(?![）)])|原为|原名|旧称/],
  [/铸造|铸成|铸的/, /铸/],
  [/多长|长度|多宽|宽度|多高|高度|周长/, /[零〇一二三四五六七八九十百千万两半\d]+(?:\.\d+)?(?:米|公里|丈|尺|里|寸)/],
  [/搬到|迁往|搬迁|迁到|迁至|迁址|内迁/, /迁|搬/],
  [/位于|位置|在哪|哪里|何处|哪儿|哪一带/, /位于|坐落|地处|今在|在成都|在今|位居|临近|在.{1,10}(?:区|路|街|岸|园|畔)|迁往|迁至/]
];
const details = /单角|双角|钟楼|大钟|攻心联|铜羊|塑像|铜鼓|井巷子|宽巷子|窄巷子|官街|兵丁|花会|旧桥|新桥|仿古桥|城墙|码头|头福街/g;
function focusOf(question) {
  const q = question.replace(/《[^》]+》/g, "").replace(/老九眼桥/g,'九眼桥旧桥').replace(/新九眼桥/g,'九眼桥新桥');
  const actions = events.filter(([ask])=>ask.test(q)).map(([,match])=>match);
  const subjects = [...new Set(q.match(details)||[])].filter(s=>s!=="铜羊"||!/单角|双角/.test(q));
  const date = /哪一?年|何时|什么时|年代|时间|哪朝|哪个朝代|多久/.test(q);
  const dated = /年|世纪|时期|朝代|明代|清代|民国|朝初|朝末|唐代|宋代/;
  const score = line => 4*actions.filter(r=>r.test(line)).length +
    5*subjects.filter(s=>line.includes(s)).length + (date&&dated.test(line)?1:0);
  const accepts = line => (!actions.length||actions.some(r=>r.test(line))) &&
    (!/搬到|迁往|搬迁|迁到|迁至|迁址|内迁/.test(q) || /迁|搬/.test(line)) &&
    (!subjects.length||subjects.some(s=>line.includes(s))) && (!date||dated.test(line)) &&
    (!/谁|何人/.test(q) || /由|主持|撰|捐|赠|题写|所建|创办|所作|所修|所书|出资|设计/.test(line));
  return {actions,subjects,date,score,accepts};
}
return {POINT_ALIASES,placesIn,focusOf,refersToSelection};
})();
if (typeof module !== "undefined" && module.exports) module.exports = TuhuiQuestion;
