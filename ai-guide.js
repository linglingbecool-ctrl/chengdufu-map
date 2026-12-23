// 舆上·成都：馆藏证据问答前端
// 功能：地点选择、馆藏证据问答、网络失败时查阅已有资料。

(function () {
  "use strict";

  const config = window.TUHUI_CONFIG || {};

  const STORAGE_KEY = "tuhui_cloudbase_publishable_key";
  const THREAD_KEY = "tuhui_agent_thread_id";

  const pointQuestions = Object.create(null);

  // ========================================================
  // 比赛演示：固定三道问题
  // ========================================================

  const demoQuestions = [
    {
      id: "jiuyanqiao-map",
      shortQuestion: "九眼桥在古图中叫什么？",
      matchPriority: 20,
      matchAll: [["九眼桥", "九贤桥"]],
      matchAny: ["古图", "图上", "地图", "名称", "称呼", "叫什么", "得名", "由来"],
      label: "古图核证",
      grade: "证据充分",
      pointId: "jiuyanqiao",
      question: "九眼桥在古图中叫什么？请给出文献依据。",
      answer: `结论
《成都府图》上写的是“九贤桥”。它的位置与今天的九眼桥相近，但只凭这幅图，还不能断定两者就是同一座桥。

文献依据
1｜馆藏古图｜古图点位记录
图中标注“九贤桥”。

2｜《成都通览》｜PDF第33页
“九眼桥（古名洪济桥，明名锁江桥，九洞……乾隆五十三年始改名九眼桥）。”

3｜《成都街巷志》｜PDF第126页
据天启《成都府志》记述，明万历二十一年（1593）起建桥，初名洪济桥，天启年间改名锁江桥。

证据边界
能够确认古图标注“九贤桥”，并确认洪济桥—锁江桥—九眼桥的文献沿革；不能确认“九贤桥”与今日九眼桥为同一地点，也不能把“贤/眼”解释为避讳、异体或讹写。`,
      evidenceIds: [
        "jiuyanqiao_map_01",
        "jiuyanqiao_tonglan_p33_01",
        "jiuyanqiao_jiexiang_p126_01"
      ]
    },
    {
      id: "jiuyanqiao-name",
      pointId: "jiuyanqiao",
      question: "九眼桥的名字是怎么来的？",
      answer: `结论
九眼桥的“九眼”，指的是老石桥的九个桥洞。这座桥初名洪济桥，后来叫锁江桥。《成都通览》把改称“九眼桥”的时间记在清乾隆五十三年（1788年）。

文献依据
1｜《成都街巷志》｜PDF第126页
2｜《成都通览》｜PDF第33页`,
      evidenceIds: ["jiuyanqiao_jiexiang_p126_01", "jiuyanqiao_tonglan_p33_01"]
    },
    {
      id: "jiuyanqiao-compare",
      matchPriority: 30,
      matchAll: [["九眼桥", "九贤桥"]],
      matchAny: ["成都通览", "成都街巷志", "两书", "对读", "差异", "不同", "分别"],
      label: "文献对读",
      grade: "文献有差异",
      pointId: "jiuyanqiao",
      question:
        "《成都通览》和《成都街巷志》关于九眼桥名称沿革分别怎么记载？两书有哪些不同？",
      answer: `结论
两书都把洪济桥、锁江桥与九眼桥置于同一桥梁沿革中，但对乾隆五十三年（1788）的表述重点不同：一书直接记为“始改名九眼桥”，另一书强调补修以及因九个桥洞形成的民间称呼。应并列保留，不能强行合并为唯一说法。

文献依据
1｜《成都通览》｜PDF第33页
记“古名洪济桥，明名锁江桥”，并称乾隆五十三年“始改名九眼桥”。

2｜《成都街巷志》｜PDF第126页
据地方志记1593年起建洪济桥、天启年间改名锁江桥，并叙清代补修与九孔俗称。

3｜《成都街巷志》｜PDF第127—128页
记录旧桥维修、1986年新桥、1992年旧桥拆除及2001年异地仿建。

证据边界
当前证据不足以判断1788年究竟是正式行政改名，还是补修后沿用民间俗称；仿古桥也不能作为明清旧桥原物。`,
      evidenceIds: [
        "jiuyanqiao_tonglan_p33_01",
        "jiuyanqiao_jiexiang_p126_01",
        "jiuyanqiao_jiexiang_p127_128_01"
      ]
    },
    {
      id: "hongpailou-boundary",
      shortQuestion: "红牌楼因何得名？",
      matchPriority: 40,
      matchAll: [["红牌楼"]],
      matchAny: ["名称", "名字", "得名", "由来", "起源", "为什么叫", "茶马", "朝贡", "嘉靖"],
      decision: "insufficient-evidence",
      label: "证据边界",
      grade: "拒绝定论",
      pointId: "hongpailou",
      question: "红牌楼的名称起源是什么？现有文献能证实吗？",
      answer: `结论
红牌楼这个地名可能与当地旧时的建筑有关。《成都街巷志》把红牌楼北街归在“以昔建筑命名”一类。到20世纪40年代，已有“成都外南红牌楼”的记载。至于牌楼何时建、为何称“红”，这两条材料还不能说明。

文献依据
1｜《成都街巷志》｜PDF第65页
书中在李家钰将军事迹的括注中使用“成都外南红牌楼”，只能证明当时地名已经明确使用。

2｜《成都街巷志》目录｜PDF第1097页
目录把“红牌楼北街”归入“以昔建筑命名”，只能作为曾有相关建筑的间接线索。

3｜项目研究缺口记录｜无PDF页码
本批两部书没有找到足以证明牌楼创建年代、形制、用途与毁坏过程的直接材料。

证据边界
“明嘉靖年间修建红牌楼”“用于接待藏族朝贡人员”“与茶马互市有关”等流行叙述，本批材料均不能直接支持。AI在证据不足时拒绝下结论，等待补查《华阳县志》原文、地方志与档案。`,
      evidenceIds: [
        "hongpailou_jiexiang_p65_01",
        "hongpailou_jiexiang_outline_01",
        "hongpailou_project_gap_01"
      ]
    }
  ];



  let activePointId = "jiuyanqiao";
  let aiApp = null;
  let busy = false;
  let conversation = [];
  let lastTopic = null;
  const questionQueue = [];
  const MAX_QUEUED_QUESTIONS = 2;

  const elements = {};

  // ========================================================
  // ID 与会话
  // ========================================================

  function createId(prefix) {
    const suffix =
      window.crypto && typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    return `${prefix}-${suffix}`;
  }

  function getThreadId() {
    let threadId = sessionStorage.getItem(THREAD_KEY);

    if (!threadId) {
      threadId = createId("tuhui-thread");
      sessionStorage.setItem(THREAD_KEY, threadId);
    }

    return threadId;
  }

  // ========================================================
  // 文本安全
  // ========================================================

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function inlineMarkup(value) {
    return String(value ?? "")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(
        /(《[^》]+》(?:（PDF第[^）]+页）)?)/g,
        '<mark class="ai-citation">$1</mark>'
      )
      .replace(
        /(PDF\s*第\s*\d+(?:\s*[—-]\s*\d+)?\s*页(?:（[左右]页）)?)/g,
        '<span class="ai-page">$1</span>'
      );
  }

  function publicFacingText(value) {
    return String(value ?? "")
      .replace(
        /review_status\s*[:：]?\s*needs_review/gi,
        "尚无定论"
      )
      .replace(
        /review_status\s*[:：]?\s*needs_research/gi,
        "仍需补充研究"
      )
      .replace(
        /verification_status\s*[:：]?\s*needs_review/gi,
        "尚无定论"
      )
      .replace(
        /verification_status\s*[:：]?\s*needs_research/gi,
        "仍需补充研究"
      )
      .replace(/\bneeds_review\b/gi, "尚无定论")
      .replace(/\bneeds_research\b/gi, "仍需补充研究");
  }

  function parseSourceHeader(text) {
    const match = String(text ?? "")
      .trim()
      .match(/^(\d+)[｜|]\s*(.+)$/);

    if (!match) {
      return null;
    }

    const number = match[1];
    const rawTitle = match[2].trim();

    const pageMatch = rawTitle.match(
      /(PDF\s*第\s*\d+(?:\s*[—-]\s*\d+)?\s*页(?:（[左右]页）)?|[^｜|]*OCR原文件第\d+[—-]\d+行)/
    );

    let title = rawTitle;
    let page = "";

    if (pageMatch) {
      page = pageMatch[1];

      title = rawTitle
        .replace(pageMatch[1], "")
        .replace(/[｜|]\s*$/, "")
        .trim();
    }

    return {
      number,
      title,
      page
    };
  }

  function renderAnswer(text, evidenceSources = []) {
    const paragraphs = [];
    const references = new Map();
    let section = "结论";
    // 兼容旧缓存，仅使用来源字段中的原文，不能把模型转述当作引文。
    for (const line of publicFacingText(text).split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^(结论|文献依据|证据等级|证据边界|OCR来源定位)(?:[：:（]|$)/.test(trimmed)) {
        section = trimmed.replace(/[：:]$/, "");
      } else if (section === "结论") {
        paragraphs.push(trimmed.replace(/^[-•]\s*/, ""));
      } else if (section === "文献依据") {
        const source = parseSourceHeader(trimmed);
        if (!source) continue;
        const book = source.title.match(/《[^》]+》/)?.[0] || source.title.match(/^[\u3400-\u9fff]{2,12}历史导读(?=｜|$)/)?.[0] ||
          (source.title.includes("古图") ? "《成都府图》" : "");
        if (!book) continue;
        const page = source.page.startsWith("PDF") ? source.page : "";
        const label = page ? `${book} · ${page}` : book;
        const origins = evidenceSources.filter(item => item.title === source.title && item.page === source.page);
        const quote = origins.length === 1 ? origins[0].quote?.trim() : "";
        if (!references.has(label) || quote) references.set(label, { book, page, quote });
      }
    }
    const answer = paragraphs.join(" ");
    const html = [`<p class="ai-answer-paragraph">${inlineMarkup(escapeHtml(answer))}</p>`];
    for (const [label, {book, page, quote}] of references) {
      const range = page.match(/第(\d+)(?:[—-](\d+))?页/);
      const links = new Map();
      if (range) {
        for (const record of window.TUHUI_EVIDENCE?.records || []) {
          if (record.title !== book || record.sourceType !== "public-domain") continue;
          for (const scan of record.pages || []) {
            if (scan.page >= +range[1] && scan.page <= +(range[2] || range[1])) links.set(scan.page, scan.src);
          }
        }
      }
      const pages = [...links].sort(([a], [b]) => a - b).map(([n, src]) =>
        `<a href="${escapeHtml(src)}" target="_blank" rel="noopener">查看第${n}页原图 ↗</a>`
      ).join(" ");
      html.push(`<small class="ai-answer-references">参考${escapeHtml(label)}${pages ? " " + pages : ""}${quote ? `<br>“${escapeHtml(quote)}”` : ""}</small>`);
    }
    return html.join("");
  }

  // ========================================================
  // 消息区域
  // ========================================================

  function addMessage(
    role,
    content,
    options = {}
  ) {
    const article =
      document.createElement("article");

    article.className =
      `ai-message ai-message--${role}`;

    const title =
      role === "assistant"
        ? "舆上·成都 · 馆藏 AI"
        : "访客提问";

    article.innerHTML = `
      <div class="ai-message-meta">

        <span>
          ${title}
        </span>

        <time>
          ${escapeHtml(
            options.status || "刚刚"
          )}
        </time>

      </div>

      <div class="ai-message-body">

        ${
          role === "assistant"
            ? renderAnswer(content)
            : `<p>${escapeHtml(content)}</p>`
        }

      </div>
    `;

    elements.messages.appendChild(
      article
    );

    elements.messages.scrollTo({
      top: elements.messages.scrollHeight,
      behavior: "smooth"
    });

    return article;
  }

  function updateAssistantMessage(
    article,
    text,
    status = "刚刚",
    evidenceSources = []
  ) {
    const body =
      article.querySelector(
        ".ai-message-body"
      );

    const time =
      article.querySelector("time");

    if (!body || !time) {
      return;
    }

    if (text) {
      body.innerHTML =
        renderAnswer(text, evidenceSources);
    } else {
      body.innerHTML = `
        <div class="ai-thinking">

          <i></i>
          <i></i>
          <i></i>

          <span>
            正在查阅点位档案与文献片段
          </span>

        </div>
      `;
    }

    time.hidden = Boolean(text);
    time.textContent = status;

    if (
      article.classList.contains(
        "is-latest-answer"
      )
    ) {
      const messageTop =
        article.getBoundingClientRect().top -
        elements.messages.getBoundingClientRect().top +
        elements.messages.scrollTop;

      elements.messages.scrollTo({
        top: Math.max(0, messageTop - 8),
        behavior:
          status === "回答完成"
            ? "smooth"
            : "auto"
      });
    } else {
      elements.messages.scrollTop =
        elements.messages.scrollHeight;
    }
  }

  // ========================================================
  // 连接状态
  // ========================================================

  function setStatus(
    label,
    state = "ready"
  ) {
    if (elements.connectionStatus) {
      elements.connectionStatus.textContent =
        label;
    }

    if (elements.liveDot) {
      elements.liveDot.dataset.state =
        state;
    }
  }

  function getPublishableKey() {
    return String(
      config.publishableKey ||
        localStorage.getItem(
          STORAGE_KEY
        ) ||
        ""
    ).trim();
  }

  function getCloudApp() {
    if (aiApp) {
      return aiApp;
    }

    if (
      !window.cloudbase ||
      typeof window.cloudbase.init !==
        "function"
    ) {
      throw new Error(
        "CloudBase Web SDK 尚未加载"
      );
    }

    const accessKey =
      getPublishableKey();

    const initOptions = {
      env: config.envId,
      region: config.region
    };

    if (accessKey) {
      initOptions.accessKey =
        accessKey;
    }

    aiApp = window.cloudbase.init(
      initOptions
    );

    return aiApp;
  }

  function getAiClient() {
    const app = getCloudApp();

    if (
      !app ||
      typeof app.ai !== "function"
    ) {
      throw new Error(
        "当前 CloudBase SDK 不包含 AI 调用模块"
      );
    }

    return app.ai();
  }

  function normalizeFunctionResult(
    response
  ) {
    let result =
      response?.result ??
      response?.data ??
      response;

    if (typeof result === "string") {
      try {
        result = JSON.parse(result);
      } catch {
        return null;
      }
    }

    if (
      result &&
      typeof result === "object" &&
      "data" in result &&
      Object.keys(result).length === 1
    ) {
      result = result.data;
    }

    return result || null;
  }

  async function callEvidenceQuestion(
    question, pointId = activePointId
  ) {
    // SDK 加载也计入等待上限，网络中断时仍可用本页资料作答。
    const request = window.tuhuiEnsureCloudBase().then(() => getCloudApp().callFunction({
      name: "askEvidenceQuestion",
      data: {
        question,
        pointId: pointId === "all" ? "" : pointId,
        requestId: createId("evidence")
      },
      parse: true
    }));

    let timeoutId;
    const clientTimeout = new Promise(
      (_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(
            Object.assign(
              new Error("在线问答暂未完成。"),
              { code: "CLIENT_TIMEOUT" }
            )
          );
        }, 28000);
      }
    );

    let response;
    try {
      response = await Promise.race([request, clientTimeout]);
    } finally {
      window.clearTimeout(timeoutId);
    }
    const result =
      normalizeFunctionResult(response);

    if (!result) {
      throw Object.assign(
        new Error("馆藏证据服务未返回有效结果"),
        { code: "INVALID_RESPONSE" }
      );
    }

    if (!result.ok) {
      throw Object.assign(
        new Error(
          result.message ||
            "馆藏证据服务暂时不可用"
        ),
        {
          code:
            result.code ||
            "SERVICE_UNAVAILABLE",
          retryAfterMs:
            result.retryAfterMs || 0
        }
      );
    }

    return result;
  }

  // ========================================================
  // 地点选择
  // ========================================================

  function selectPoint(
    pointId,
    shouldScroll = false,
    notifyMap = true
  ) {
    if (!pointQuestions[pointId]) {
      return;
    }

    if (pointId !== activePointId) lastTopic = null;
    activePointId = pointId;

    document
      .querySelectorAll(
        "[data-ai-point]"
      )
      .forEach((button) => {
        button.classList.toggle(
          "is-active",
          button.dataset.aiPoint ===
            pointId
        );
      });

    if (elements.pointSelect) elements.pointSelect.value = activePointId;

    if (notifyMap && pointId !== "all") {
      document.dispatchEvent(
        new CustomEvent(
          "tuhui:ai-point-selected",
          {
            detail: {
              pointId
            }
          }
        )
      );
    }

    if (elements.input) {
      elements.input.placeholder =
        pointId === "all"
          ? "输入地点或历史问题，检索全部馆藏文献……"
          : `向馆藏 AI 询问${pointQuestions[pointId].name}……`;
    }

    if (shouldScroll) {
      document
        .querySelector("#map")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });

      window.setTimeout(() => {
        elements.input?.focus();
      }, 550);
    }
  }

  // ========================================================
  // 发送问题
  // ========================================================

  function findDemoQuestion(questionId) {
    return demoQuestions.find(
      (item) => item.id === questionId
    );
  }

  function normalizeDemoQuestionText(
    value
  ) {
    return String(value || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}]+/gu, "");
  }

  function findDemoQuestionByText(
    question
  ) {
    const normalized =
      normalizeDemoQuestionText(
        question
      );

    return demoQuestions.find((item) =>
      normalizeDemoQuestionText(item.question) === normalized ||
      (item.shortQuestion && normalizeDemoQuestionText(item.shortQuestion) === normalized)
    ) || null;
  }

  // Resolve a short follow-up at submission time, before the map or queue changes.
  // Only the subject is carried forward, never a previous generated answer.
  function contextualQuestion(question, pointId) {
    const {placesIn, POINT_ALIASES} = TuhuiQuestion;
    const ids = placesIn(question);
    if (ids.length > 1) { lastTopic = null; return question; }
    const detail = question.match(/单角铜羊|双角铜羊|铜羊|钟楼|大钟|攻心联|旧桥|新桥|城墙|花会|塑像|文殊院街/)?.[0];
    const short = question.replace(/^(?:请问一下|请问|那么|那(?!里|座|条)|所以)+/, "");
    const refer = /^(?:这里|那里|它|这个地方|该地|这座|这条|那座|那条|何时|哪年|哪一年|谁|由谁|什么时|位于|在哪|以前|原来|后来|当时|为什么|怎么|是|有多|还有|建于|叫什么|单角|双角|上联|下联|原文|全联|旧桥|新桥|钟楼|大钟|铜羊|城墙|最早|前身|在古图)/.test(short);
    if (ids.length) {
      lastTopic = {id:ids[0],detail};
      return question;
    }
    if (!refer || /《(?!成都府图)/.test(question) ||
        (/^(为什么|怎么|谁|何时|哪年|以前|最早)/.test(short) && !TuhuiQuestion.refersToSelection(short))) {
      lastTopic = null;
      return question;
    }
    const id = lastTopic?.id || pointId;
    const name = POINT_ALIASES[id]?.[0];
    if (!name) return question;
    const subject = detail || (/^(这里|那里|该地|这个地方)/.test(short) ? "" : lastTopic?.detail);
    let rest = short.replace(/^(?:这里|那里|这个地方|该地|它|这座桥|这座寺庙|这条街)/, "");
    if (/^(单角|双角)的/.test(rest) && id === "qingyanggong") rest = rest.replace(/^(单角|双角)的/, "$1铜羊");
    const prefix = subject && !rest.includes(subject) && !/^(单角|双角)/.test(rest) ? subject : "";
    lastTopic = {id,detail:rest.match(/单角铜羊|双角铜羊/)?.[0] || subject};
    return name + prefix + rest;
  }

  function queueQuestion(question, pointId = activePointId) {
    const normalized =
      normalizeDemoQuestionText(question);
    const duplicate =
      questionQueue.some(
        (item) =>
          normalizeDemoQuestionText(item.question) ===
          normalized
      );

    if (!duplicate) {
      if (
        questionQueue.length >=
        MAX_QUEUED_QUESTIONS
      ) {
        setStatus("请先等待前面的回答，当前问题已保留在输入框", "working");
        return;
      }
      questionQueue.push({question, pointId, query:contextualQuestion(question,pointId)});
    }

    elements.input.value = "";
    setStatus(
      `问题已排队 · 前方 ${Math.max(1, questionQueue.length)} 条`,
      "working"
    );
  }

  function processNextQueuedQuestion() {
    if (busy || !questionQueue.length) {
      return;
    }

    const next = questionQueue.shift();
    window.setTimeout(
      () => sendQuestion(next.question, next.pointId, next.query),
      120
    );
  }

  function appendConversationPair(question, answer) {
    conversation.push(
      {
        id: createId("msg"),
        role: "user",
        content: question
      },
      {
        id: createId("msg"),
        role: "assistant",
        content: answer
      }
    );
  }

  async function sendDemoQuestion(demo) {
    if (!demo || busy) return;

    busy = true;
    activePointId = demo.pointId;
    selectPoint(demo.pointId, false, true);

    elements.sendButton.disabled = true;
    elements.input.disabled = true;

    setStatus("查阅资料", "working");

    elements.messages
      .querySelectorAll(".is-latest-question, .is-latest-answer")
      .forEach((article) => {
        article.classList.remove("is-latest-question", "is-latest-answer");
      });

    const userArticle = addMessage("user", demo.question);
    const assistantArticle = addMessage("assistant", "", {
      status: "查阅中"
    });

    userArticle.classList.add("is-latest-question");
    assistantArticle.classList.add("is-latest-answer", "is-demo-answer");
    elements.messages.classList.add("has-answer-focus");

    updateAssistantMessage(assistantArticle, "", "查阅中");


    updateAssistantMessage(assistantArticle, demo.answer, "馆藏问答");

    assistantArticle.dataset.answerRoute = demo.decision || "preset-verified";
    appendConversationPair(demo.question, demo.answer);
    setStatus("回答完成", "ready");

    busy = false;
    elements.sendButton.disabled = false;
    elements.input.disabled = false;
    elements.input.value = "";
    processNextQueuedQuestion();
  }

  // 只处理有对应原页或导读的单一问题。其他书目、细节及复合提问继续查全库。
  function verifiedPointAnswer(question, pointId) {
    const subject = normalizeDemoQuestionText(question).replace(/^(?:请问|请|能否|可以)?(?:介绍一下|介绍|讲讲|说说)?/, "")
      .replace(/[吗呢呀啊吧]+$/, "");
    const q = subject.replace(/成都|清代|清朝|今天|如今|今日|现在|当年|当时|的/g, "");
    function cited(answer, ...ids) {
      const sources = ids.map(id => window.TUHUI_EVIDENCE?.byId?.[id]);
      if (!sources.every(r => r?.title && r.pageLabel)) return null;
      const refs = sources.map((r, i) => `${i+1}｜${r.title}｜${r.pageLabel}`).join("\n");
      return {answer: `结论\n${answer}\n\n文献依据\n${refs}`, route: "verified-point"};
    }
    // 《成都通览》PDF 第37页（书页25）分项与总数并列，不能用乘法改写原书。
    if (subject.includes("成都通览") && (subject.includes("满城") || pointId === "mancheng") &&
        /官街|兵丁胡同/.test(subject) &&
        !subject.replace(/成都通览|满城|八旗|官街|兵丁胡同|有多少条|几条|共多少条|如何|怎样|怎么|记载|记述|写|说|和|与|的|是|中|里|有|各|共/g, ""))
      return cited("《成都通览》记满城每旗有一条官街，八旗共八条。书中先写“披甲兵丁小胡同三条”，又记“兵丁胡同共三十三条”。原文未说明两处的统计口径，不能直接按每旗三条推算总数。", "mancheng_tonglan_p37_01");
    if (/^成都街巷志(?:中|里|上)?(?:说|记载)?满城(?:内|里)?(?:有|共有)?多少条兵丁(?:驻地)?街巷$/.test(subject.replace(/的/g,"")))
      return cited("《成都街巷志》据《成都满蒙族志》记载，满城有42条兵丁驻地街巷。", "mancheng_jiexiang_p29_01");
    if (/^(?:这幅|这张)?(?:成都府图|古图)(?:是|绘于|绘制于|画于|制作于|出自)?(?:哪一?年|什么时候|哪个朝代|哪个时期|什么年代|什么时期|哪个年代|哪朝)(?:画|绘制|绘|制作|的|画的|绘制的)?$/.test(subject))
      return {answer:"据项目档案，这幅《成都府图》绘于清乾隆初年。档案没有标出确切年份。",route:"point-guide"};
    if (/[《》]/.test(question.replace("《成都府图》", "")) || /通览|街巷志/.test(subject)) return null;
    if (/宽窄巷子/.test(q) && (/满城|少城/.test(q) || pointId === "mancheng")) {
      const relation = q.replace(/^(为什么说|为何说|请解释)|满城|少城|宽窄巷子|之间|和|与|跟|只是|仅是|原本是|曾经是|曾是/g, s => s.endsWith("是") ? "是" : "");
      if (/^(?:(?:有|是)?(?:什么|怎样|何|啥)?(?:历史)?(?:关系|联系|关联|渊源|区别|不同)|(?:是不是|是否|就是|是)(?:同一个地方|一回事|一部分)?|等同于|属于)$/.test(relation))
        return cited("今天的宽窄巷子保留了清代成都满城的一部分街巷。满城又称少城，是成都府城西部的八旗驻防城，范围比今天的宽窄巷子大得多。1912年后，满城的城墙逐步拆除。宽巷子、窄巷子和井巷子后来一起改造，形成了今天的街区。",
          "mancheng_tonglan_p37_01", "mancheng_jiexiang_p29_01", "mancheng_jiexiang_p32_01", "mancheng_jiexiang_p883_884_01");
    }
    const authorship = q.replace(/武侯祠|攻心联/g, "");
    if (/^(?:武侯祠)?攻心联(?:上联|下联|原文|全文|内容|上下联)(?:是什么|写什么|怎么写|是什么内容)?$/.test(q)) {
      const first = "能攻心则反侧自消，从古知兵非好战", second = "不审势即宽严皆误，后来治蜀要深思";
      const answer = q.includes("上联") ? "上联是“"+first+"”。" : /联下联/.test(q) ? "下联是“"+second+"”。" : "“"+first+"；"+second+"。”";
      return cited(answer,"wuhouci_jiexiang_p299_300_01");
    }
    if (q.includes("攻心联") && /谁|作者|撰写者|何时|哪一年|哪年|什么年代|什么时候|时间/.test(authorship) &&
        !authorship.replace(/作者|撰写者|谁|是|由|在|于|和|哪一年|哪年|年代|时间|何时|什么时候|什么年代|写|撰写|题写|创作/g, ""))
      return cited("武侯祠的“攻心联”由赵藩于清光绪二十八年（1902年）撰写。", "wuhouci_jiexiang_p299_300_01");
    if ((q.includes("青羊宫") || pointId === "qingyanggong") && /^(?:青羊宫)?(?:一对|两只|单角|双角)?铜羊(?:有什么来历|来历是什么|来历|由来|有什么由来|是怎么来|怎么来|从哪[里儿]来|何时铸造|是哪年来)$/.test(q))
      return cited("青羊宫的两只铜羊来历不同。清雍正元年（1723年），张鹏翮从北京购得单角铜羊，赠给青羊宫。双角铜羊则是清道光九年（1829年）在成都铸造的。", "qingyanggong_jiexiang_p530_01", "qingyanggong_tonglan_p39_01");

    const points = typeof allPoints === "undefined" ? [] : allPoints;
    // Keep simple date/person questions separate from comparisons and requests for a particular book.
    const buildQuestion = text => /建|修|开工|动工|落成|竣工|完工/.test(text) &&
      !text.replace(/谁主持|谁负责|最早|当初|最初|哪一年|哪年|什么年代|什么时候|何时|何人|始建|建造|建成|建好|修建|修筑|建起来|建桥|动工|开工|落成|完工|竣工|多久|用时|花了|用了|多长时间|开始|是|从|由|于|在|谁|建|修/g,"");
    const bridge = q.replace(/^(?:老|旧)?九眼桥(?:老桥|旧桥)?/,"");
    if (q !== bridge && buildQuestion(bridge))
      return cited("明万历二十一年（1593年），四川布政使余一龙主持修建老九眼桥，历时五年建成。桥最初叫洪济桥。","jiuyanqiao_jiexiang_p126_01");
    if (q !== bridge && bridge.includes("拆") && !bridge.replace(/是|在|于|哪年|哪一年|什么时候|何时|被|拆除|拆掉|拆|了/g,""))
      return cited("老九眼桥于1992年拆除。1986年通车的新九眼桥位于旧桥上游。","jiuyanqiao_jiexiang_p127_128_01");
    if (/^(?:满城|少城)/.test(q) && buildQuestion(q.slice(2)) && !/谁|何人/.test(q))
      return cited("据《成都街巷志》，成都满城于1721年动工，修了二十多年。该书把1718年安排八旗驻防与1721年动工分开记载。《成都通览》则记为康熙五十七年（1718年）所筑。","mancheng_jiexiang_p28_01","mancheng_tonglan_p37_01");
    if (/^(?:青羊宫)?(?:单角|独角)?铜羊(?:是谁送|由谁赠送|谁送|是谁捐赠|是谁赠送|是谁赠予|是谁买|从哪里来|从哪儿来)(?:给青羊宫|来|青羊宫)?$/.test(q))
      return cited("单角铜羊是张鹏翮于1723年从北京购得后赠给青羊宫的。","qingyanggong_jiexiang_p530_01");
    if (/^文殊院街(?:以前|原来|清代|曾经|最早)?(?:叫什么|叫啥|旧名是什么|原名是什么)(?:名字)?$/.test(q))
      return cited("清代，今天的文殊院街与五岳宫街、酱园公所街连成一条街，总称头福街。","wenshuyuan_jiexiang_p708_709_01");
    function guided(id, fact, answer) {
      const point = points.find(p=>p.id===id);
      return point && fact.test(point.extended) ? {answer:answer+"（据"+point.nameModern.split("（")[0]+"历史导读）",route:"point-guide"} : null;
    }
    if (/^(?:华西坝|华西校区|华西协合大学)(?:老)?钟楼/.test(q) &&
        buildQuestion(q.replace(/^(?:华西坝|华西校区|华西协合大学)(?:老)?钟楼/,"")) && !/谁|何人|多久|多长/.test(q))
      return guided("huaxiba",/1926年.{0,3}钟楼落成/,"华西坝钟楼于民国十五年（1926年）落成。");
    if (/^(?:(?:四川大学|川大)(?:跟|和|与)华西医科大学|华西医科大学(?:跟|和|与|并入)(?:四川大学|川大))(?:是|于|在)?(?:什么时候|哪一年|何时|哪年)(?:合并|合校)?$/.test(q))
      return guided("sichuandaxue",/2000年与华西医科大学合并/,"四川大学和华西医科大学于2000年合并。");
    if (/^(?:四川大学|川大)(?:最早)?前身(?:是什么|是哪个学校|是哪所学校|有哪些|叫什么)?$/.test(q))
      return guided("sichuandaxue",/1896年.*四川中西学堂/,"1896年创办的四川中西学堂是四川大学的前身之一。1931年，国立成都大学、国立成都师范大学和公立四川大学合并，成立国立四川大学。");
    if (/^(?:支机石|支矶石|知机石|支機石|支几石)(?:原石|真石)?(?:在|位于|移到)(?:哪|哪里|哪儿|何处|什么地方)(?:了)?$/.test(q))
      return guided("zhijishi",/1985年石移文化公园/,"支机石原石于1985年移入成都文化公园，支矶石街口的是复制品。");
    const modern = p => p.nameModern.split("（")[0];
    const lookup = name => points.find(p => name === "这里" ? p.id === pointId : modern(p) === name);
    const mapName = subject.match(/^(.+?)(?:在|于)(?:古图|成都府图)(?:上|中|里)?(?:叫什么(?:名字)?|怎么写|怎么标注|标作什么|有标注|有标出)$/);
    if (mapName) {
      const point = lookup(mapName[1]);
      if (!point?.nameAncient) return null;
      if (point.id === "jiuyanqiao") return {...findDemoQuestion("jiuyanqiao-map"), route:"point-guide"};
      const answer = point.nameAncient.startsWith("古图未标注")
        ? `《成都府图》没有标注“${modern(point)}”。网站标出的是今天的位置。`
        : `《成都府图》在这一处标的是“${point.nameAncient}”。`;
      return {answer, route:"point-guide"};
    }
    const where = subject.match(/^(.+?)(?:位于|在)(?:成都)?(?:哪儿|哪里|何处|什么地方|什么位置|哪一带|哪)$/);
    if (where) {
      const point = lookup(where[1]);
      if (!point) return null;
      // 仅摘取明确含方位的导读首句。不能凭点位坐标反推现址。
      const location = [point.quick,point.extended].map(t => t?.split(/[。；\n]/)[0])
        .find(line => line && /位于|坐落|在(?:成都|今|合江亭|文庙前街|督院街|旧城)|在.{1,6}畔/.test(line));
      if (location) return {answer: `据${modern(point)}的历史导读，${location}。`, route:"point-guide"};
    }
    const point = lookup(subject.replace(/的?(?:简介|是什么地方)$/, ""));
    if (point?.quick && /介绍|讲讲|说说|简介|是什么地方/.test(question))
      return {answer: `据${modern(point)}的历史导读，${point.quick}`, route: "point-guide"};
    return null;
  }

  function localEvidenceFallback(question, pointId, preview = false) {
    // 只在本页已载入的历史导读和核验卡中选句，不将其他书的记载归给指定书名。
    const points = typeof allPoints === "undefined" ? [] : allPoints;
    const ids = TuhuiQuestion.placesIn(question);
    const focus = TuhuiQuestion.focusOf(question);
    const explicit = ids[0];
    const selected = explicit || (TuhuiQuestion.refersToSelection(question) ? pointId : "");
    const point = points.find(p => p.id === selected);
    const name = (point?.nameModern || pointQuestions[selected]?.name || "").split("（")[0];
    const title = question.match(/《[^》]+》/)?.[0] || ["成都通览","成都街巷志"].find(t=>question.includes(t));
    if (ids.length > 1) {
      if (preview) return "";
      const names = ids.map(id=>TuhuiQuestion.POINT_ALIASES[id][0]);
      if (!title && ids.length === 2 && /区别|不同|分别在哪|各在哪|各有什么特点/.test(question)) {
        const pair = ids.map(id=>points.find(p=>p.id===id)?.quick?.split("。")[0]);
        if (pair.every(Boolean)) return "据两处历史导读，"+pair.join("。")+"。";
      }
      return "目前还不能从同一条记载中确认"+names.join("和")+"之间的关系。可以分别查证它们的旧称或年代。";
    }
    const scope = "这里可以查成都旧地名、古图和地方文献。请补充想了解的地点或书名，例如“九眼桥最早叫什么？”";
    if (!selected || selected === "all" || !name) return preview ? "" : scope;
    if (!preview && !title && selected === "hongpailou" && /得名|起源|来历|由来|为什么叫/.test(question))
      return findDemoQuestion("hongpailou-boundary").answer;
    if (!preview && !title && selected === "jiuyanqiao") {
      if (/古图|图上|九贤桥/.test(question) && /名字|叫什么|标注|标为|标作|怎么写|同一座/.test(question)) return findDemoQuestion("jiuyanqiao-map").answer;
      if (/名字|得名|为什么叫|名称由来/.test(question) && !/多长|多少|谁|长度|宽度/.test(question)) return findDemoQuestion("jiuyanqiao-name").answer;
    }
    const topic = question.replace(name, "").replace(title || "", "")
      .replace(/请问|介绍一下|介绍|讲讲|这里|这个|一下|历史|记载|什么|怎么/g, " ");
    const tokens = topic.match(/[\u3400-\u9fff0-9]{2,}/g)?.flatMap(part =>
      Array.from({length: part.length - 1}, (_, i) => part.slice(i, i + 2))) || [];
    const score = line => focus.accepts(line) ? focus.score(line)*2 +
      tokens.filter(token=>line.includes(token)).length*2 : -1;
    const records = (window.TUHUI_EVIDENCE?.byPoint?.[selected] || [])
      .filter(r => r.pageLabel.startsWith("PDF") && (!title || title === r.title || "《"+title+"》" === r.title));
    const best = records.map(r => ({r, rank:score(r.proves)})).sort((a,b) => b.rank-a.rank)[0];
    // 等待在线答复时只展示核验卡本身明确覆盖的主题，不提前展示仅靠地名命中的导读。
    if (preview && (!best || new Set(tokens.filter(token => best.r.proves.includes(token))).size < 2)) return "";
    if (best && best.rank >= 2 && !/街巷结构|等记载|之间的关系/.test(best.r.proves.replace(/形制等记载/,"形制"))) {
      const r = best.r;
      const fact = r.proves.replace(/^能够(?:证明|支持)/, "").replace(/(?:等记载|的记载|的叙述)。$/, "。")
        .replace(/^1902年赵藩撰写“攻心联”.*$/, "武侯祠的“攻心联”是赵藩在1902年写的。");
      return `结论\n${fact}\n\n文献依据\n1｜${r.title}｜${r.pageLabel}`;
    }
    if (title) return `目前还不能根据${title}确认${name}的这一细节。可以补充章节或旧地名，进一步查找。`;
    if (!point?.quick) return scope;
    const sentences = [point.quick,point.extended].filter(Boolean).join("\n").split(/(?<=[。！？])|\n/).map(s=>s.trim()).filter(Boolean);
    const related = sentences.sort((a,b) => score(b)-score(a))[0];
    if (related && score(related) >= 2) return `据${name}的历史导读，${related}`;
    if (/简介|介绍|讲讲|说说|概况|沿革|历史$/.test(question)) return `据${name}的历史导读，${point.quick}`;
    return `目前查到的${name}资料还不能确认这一点。可以补充具体的年代、旧称或书名。`;
  }

  async function sendQuestion(question, pointId = activePointId, queuedQuery) {
    const cleanedQuestion =
      String(question || "").trim();

    if (!cleanedQuestion) {
      return;
    }

    if (busy) {
      queueQuestion(cleanedQuestion, pointId);
      return;
    }

    const query = queuedQuery || contextualQuestion(cleanedQuestion,pointId);
    const matchedDemo = findDemoQuestionByText(query);

    if (matchedDemo) {
      const draft = elements.input.value.trim() === cleanedQuestion ? "" : elements.input.value;
      await sendDemoQuestion({...matchedDemo, question: cleanedQuestion});
      elements.input.value = draft;
      return;
    }

    busy = true;

    // 实时检索期间仍允许输入下一问；再次提交时进入长度为2的本地队列。
    elements.sendButton.disabled = false;
    elements.input.disabled = false;
    // 排队问题不能清掉读者正在写的下一问。
    if (elements.input.value.trim() === cleanedQuestion) elements.input.value = "";

    setStatus(
      "正在检索馆藏证据",
      "working"
    );

    elements.messages
      .querySelectorAll(
        ".is-latest-question, .is-latest-answer"
      )
      .forEach((article) => {
        article.classList.remove(
          "is-latest-question",
          "is-latest-answer"
        );
      });

    const userArticle = addMessage(
      "user",
      cleanedQuestion
    );

    const assistantArticle =
      addMessage(
        "assistant",
        "",
        {
          status: "查阅中"
        }
      );

    userArticle.classList.add(
      "is-latest-question"
    );

    assistantArticle.classList.add(
      "is-latest-answer"
    );

    elements.messages.classList.add(
      "has-answer-focus"
    );

    updateAssistantMessage(
      assistantArticle,
      "",
      "查阅中"
    );

    conversation.push({id: createId("msg"), role: "user", content: cleanedQuestion});

    try {
      updateAssistantMessage(
        assistantArticle,
        "",
        "证据排序中"
      );

      let result = verifiedPointAnswer(query, pointId);
      if (!result) {
        const preview = window.setTimeout(() => {
          const fact = localEvidenceFallback(query, pointId, true);
          if (fact) updateAssistantMessage(assistantArticle, fact.replace("结论\n", "结论\n相关记载（仍在查阅）　"), "查阅中");
        }, 3000);
        try {
          result = await callEvidenceQuestion(query, pointId);
        } catch (error) {
          console.info("AI_GUIDE_FALLBACK", error?.code || error?.name);
        } finally {
          window.clearTimeout(preview);
        }
      }
      // 旧云函数和旧缓存有时只有运行状态和书目，不能将其当作回答。
      const text = typeof result?.answer === "string" ? result.answer.trim() : "";
      const conclusion = text.split(/\n文献依据/)[0].replace(/^结论\s*/, "").trim();
      const local = !conclusion || result.route === "raw-evidence" ||
        /未完成文字生成|当前仅返回馆藏|不生成综合结论|暂时无法生成|^检索到相关材料 \d+ 条/.test(conclusion);
      // If the service only found a weak excerpt, prefer a directly applicable guide sentence.
      const fallback = local || result?.route === "evidence-summary" && !result.evidenceCount
        ? localEvidenceFallback(query,pointId) : "";
      const answer = fallback || text;
      conversation.push({id: createId("msg"), role: "assistant", content: answer});
      updateAssistantMessage(assistantArticle, answer, "回答完成",
        local || result.route === "evidence-summary" || !Array.isArray(result.evidenceSources) ? [] : result.evidenceSources);
      assistantArticle.dataset.answerRoute = local ? "local-evidence" : result.route || "realtime-model";
      setStatus("回答完成", "ready");
    }
    finally {
      busy = false;

      elements.sendButton.disabled =
        false;

      elements.input.disabled =
        false;

      elements.input.focus();
      processNextQueuedQuestion();
    }
  }

  // ========================================================
  // 新对话
  // ========================================================

  function clearConversation() {
    if (busy) { setStatus("请等待当前回答后再开启新对话", "working"); return; }
    conversation = [];
    lastTopic = null;
    questionQueue.length = 0;

    sessionStorage.removeItem(
      THREAD_KEY
    );

    elements.messages.innerHTML = `
      <article class="ai-message ai-message--assistant">

        <div class="ai-message-meta">

          <span>
            舆上·成都 · 馆藏 AI
          </span>

          <time>
            新对话
          </time>

        </div>

        <div class="ai-message-body">

          <p>
            对话已清空。可选择“所有点位”检索全部文献，或选择地点提问。
          </p>

        </div>

      </article>
    `;

    elements.messages.classList.remove(
      "has-answer-focus"
    );

    if (elements.pointSelect) elements.pointSelect.value = activePointId;

    setStatus(
      "馆藏知识库待命",
      "ready"
    );
  }

  // ========================================================
  // 事件
  // ========================================================

  function bindEvents() {
    elements.form.addEventListener(
      "submit",
      (event) => {
        event.preventDefault();

        sendQuestion(
          elements.input.value
        );
      }
    );

    elements.input.addEventListener(
      "keydown",
      (event) => {
        if (
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.isComposing && event.keyCode !== 229
        ) {
          event.preventDefault();

          elements.form.requestSubmit();
        }
      }
    );

    document.addEventListener(
      "click",
      (event) => {
        const pointButton =
          event.target.closest(
            "[data-ai-point]"
          );

        if (pointButton) {
          selectPoint(
            pointButton.dataset.aiPoint,
            !pointButton.closest(
              "#aiPointTabs"
            )
          );

          return;
        }

        const questionButton =
          event.target.closest(
            "[data-ai-question]"
          );

        if (questionButton) {
          const demo = findDemoQuestion(
            questionButton.dataset.demoQuestion
          );

          if (demo) {
            sendDemoQuestion(demo);
          } else {
            sendQuestion(
              questionButton.dataset
                .aiQuestion
            );
          }
        }
      }
    );

    window.addEventListener("tuhui:account-changed", () => { lastTopic = null; });

    elements.clearButton.addEventListener(
      "click",
      clearConversation
    );

    elements.pointSelect.addEventListener("change", () => {
      selectPoint(elements.pointSelect.value);
    });

    elements.saveAccessKey.addEventListener(
      "click",
      () => {
        const key =
          elements.accessKeyInput.value.trim();

        if (!key) {
          localStorage.removeItem(
            STORAGE_KEY
          );
        } else {
          localStorage.setItem(
            STORAGE_KEY,
            key
          );
        }

        window.location.reload();
      }
    );

    document.addEventListener(
      "tuhui:map-select-ai-point",
      (event) => {
        const pointId =
          event.detail?.pointId;

        if (!pointQuestions[pointId]) {
          return;
        }

        selectPoint(
          pointId,
          false,
          false
        );
      }
    );
  }

  // ========================================================
  // 初始化
  // ========================================================

  function initAiGuide() {
    elements.messages =
      document.querySelector(
        "#aiMessages"
      );

    elements.pointSelect = document.querySelector("#aiPointSelect");

    elements.form =
      document.querySelector(
        "#aiAskForm"
      );

    elements.input =
      document.querySelector(
        "#aiQuestionInput"
      );

    elements.sendButton =
      document.querySelector(
        "#aiSendButton"
      );

    elements.clearButton =
      document.querySelector(
        "#aiClearConversation"
      );

    elements.connectionStatus =
      document.querySelector(
        "#aiConnectionStatus"
      );

    elements.liveDot =
      document.querySelector(
        ".ai-live-dot"
      );

    elements.setup =
      document.querySelector(
        "#aiSetup"
      );

    elements.accessKeyInput =
      document.querySelector(
        "#aiAccessKeyInput"
      );

    elements.saveAccessKey =
      document.querySelector(
        "#aiSaveAccessKey"
      );

    if (
      Object.values(elements).some(
        (element) => !element
      )
    ) {
      return;
    }

    elements.accessKeyInput.value =
      getPublishableKey();

    for (const option of elements.pointSelect.options) {
      pointQuestions[option.value] = { name: option.textContent.trim() };
    }
    bindEvents();

    selectPoint(
      activePointId,
      false,
      false
    );

    if (
      window.cloudbase &&
      typeof window.cloudbase.init ===
        "function"
    ) {
      setStatus(
        "馆藏知识库待命",
        "ready"
      );
    } else {
      setStatus(
        "等待 CloudBase SDK",
        "working"
      );
      window.tuhuiEnsureCloudBase().then(() => {
        if (!busy) setStatus("馆藏知识库待命", "ready");
      }).catch(() => {
        if (!busy) setStatus("可查阅点位导读", "ready");
      });
    }
  }

  if (
    document.readyState ===
    "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      initAiGuide
    );
  } else {
    initAiGuide();
  }
})();
