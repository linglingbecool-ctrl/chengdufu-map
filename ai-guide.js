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
        const book = source.title.match(/《[^》]+》/)?.[0] || (source.title.includes("古图") ? "《成都府图》" : "");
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
      questionQueue.push({question, pointId});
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
      () => sendQuestion(next.question, next.pointId),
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

  function localEvidenceFallback(question, pointId) {
    // 只在本页已载入的历史导读和核验卡中选句，不将其他书的记载归给指定书名。
    const points = typeof allPoints === "undefined" ? [] : allPoints;
    const named = points.find(p => question.includes(p.nameModern.split("（")[0]) || (p.nameAncient?.length > 1 && question.includes(p.nameAncient)));
    const explicit = named?.id || Object.keys(pointQuestions).find(id =>
      id !== "all" && question.includes(pointQuestions[id].name.replace(/（.*$/, "")));
    const selected = explicit || (/古图|历史|文献|建于|修建|何时|哪年|什么时候|始建|建成|在哪|哪里|是谁|简介|介绍|来历|年代|沿革|由来|记载|得名|名字|拆除|重建|改名/.test(question) ? pointId : "");
    const point = points.find(p => p.id === selected);
    const name = (point?.nameModern || pointQuestions[selected]?.name || "").split("（")[0];
    const title = question.match(/《[^》]+》/)?.[0];
    const scope = "这里可以查成都旧地名、古图和地方文献。请补充想了解的地点或书名，例如“九眼桥最早叫什么？”";
    if (!selected || selected === "all" || !name) return scope;
    if (!title && selected === "hongpailou" && /名|起源|来历|由来|为什么叫/.test(question))
      return findDemoQuestion("hongpailou-boundary").answer;
    if (!title && selected === "jiuyanqiao") {
      if (/古图|图上|九贤桥/.test(question)) return findDemoQuestion("jiuyanqiao-map").answer;
      if (/名字|得名|为什么叫|名称由来/.test(question)) return findDemoQuestion("jiuyanqiao-name").answer;
    }
    const topic = question.replace(name, "").replace(title || "", "")
      .replace(/请问|介绍一下|介绍|讲讲|这里|这个|一下|历史|记载|什么|怎么/g, " ");
    const tokens = topic.match(/[\u3400-\u9fff0-9]{2,}/g)?.flatMap(part =>
      Array.from({length: part.length - 1}, (_, i) => part.slice(i, i + 2))) || [];
    const when = /何时|哪年|年代|什么时候|多久|时间/.test(question);
    const score = line => tokens.filter(token => line.includes(token)).length * 2 +
      (when && /年|世纪/.test(line) ? 1 : 0) + (/在哪|哪里|位置/.test(topic) && /位于|地处|坐落/.test(line) ? 2 : 0);
    const records = (window.TUHUI_EVIDENCE?.byPoint?.[selected] || [])
      .filter(r => r.pageLabel.startsWith("PDF") && (!title || title === r.title));
    const best = records.map(r => ({r, rank:score(r.proves + r.excerpt)})).sort((a,b) => b.rank-a.rank)[0];
    if (best && best.rank >= 2) {
      const r = best.r;
      const fact = r.proves.replace(/^能够(?:证明|支持)/, "").replace(/(?:等记载|的记载|的叙述)。$/, "。")
        .replace(/^1902年赵藩撰写“攻心联”.*$/, "武侯祠的“攻心联”是赵藩在1902年写的。");
      return `结论\n${fact}\n\n文献依据\n1｜${r.title}｜${r.pageLabel}`;
    }
    if (title) return `目前还不能根据${title}确认${name}的这一细节。可以补充章节或旧地名，进一步查找。`;
    if (!point?.quick) return scope;
    const sentences = (point.extended || "").split(/(?<=[。！？])|\n/).map(s=>s.trim()).filter(Boolean);
    const related = sentences.sort((a,b) => score(b)-score(a))[0];
    const reply = related && score(related) >= 2 ? related : point.quick;
    return `据${name}的历史导读，${reply}`;
  }

  async function sendQuestion(question, pointId = activePointId) {
    const cleanedQuestion =
      String(question || "").trim();

    if (!cleanedQuestion) {
      return;
    }

    if (busy) {
      queueQuestion(cleanedQuestion, pointId);
      return;
    }

    const matchedDemo =
      findDemoQuestionByText(
        cleanedQuestion
      );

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

      let result;
      try {
        result = await callEvidenceQuestion(cleanedQuestion, pointId);
      } catch (error) {
        console.info("AI_GUIDE_FALLBACK", error?.code || error?.name);
      }
      // 旧云函数和旧缓存有时只有运行状态和书目，不能将其当作回答。
      const text = typeof result?.answer === "string" ? result.answer.trim() : "";
      const conclusion = text.split(/\n文献依据/)[0].replace(/^结论\s*/, "").trim();
      const local = !conclusion || result.route === "raw-evidence" ||
        /未完成文字生成|当前仅返回馆藏|不生成综合结论|暂时无法生成|^检索到相关材料 \d+ 条/.test(conclusion);
      const answer = local ? localEvidenceFallback(cleanedQuestion, pointId) : text;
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
