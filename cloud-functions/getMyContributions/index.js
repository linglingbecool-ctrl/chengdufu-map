const cloudbase = require("@cloudbase/node-sdk");
const numbers = require("./memory-numbers");

const app = cloudbase.init({
  env: cloudbase.SYMBOL_CURRENT_ENV
});

const db = app.database();
const auth = app.auth();

const isPublished = post => post?.status === "approved" && post.consentToPublish === true && post.rightsConfirmed === true;
// Include approvals since the 1218 release without notifying everyone about historical posts.
const approvalStart = Date.parse("2026-12-18T20:06:09+08:00");
function recentApproval(post) {
  const value = post.humanReviewedAt?.$date ?? post.humanReviewedAt;
  const time = value?.$numberLong ? Number(value.$numberLong) : new Date(value).getTime();
  return isPublished(post) && time >= approvalStart;
}

async function readApprovals(ids, ownerIds) {
  const invalid = { ok: false, message: "无法确认这批投稿的已读状态。" };
  if (!Array.isArray(ids) || !ids.length || ids.length > 20 || new Set(ids).size !== ids.length ||
      !ids.every(id => typeof id === "string" && /^[\w-]{1,128}$/.test(id))) return invalid;
  const filter = {
    _id: db.command.in(ids), userId: db.command.in(ownerIds),
    status: "approved", consentToPublish: true, rightsConfirmed: true
  };
  const posts = db.collection("contributions");
  const found = await posts.where(filter).field(approvalFields).limit(ids.length).get();
  if (found?.data?.length !== ids.length || !found.data.every(recentApproval)) return invalid;
  if (found.data.some(post => post.approvalRead !== true)) {
    const result = await posts.where(filter).update({ approvalRead: true });
    if (!result || result.code) throw new Error("已读状态暂未保存");
  }
  return { ok: true };
}

const approvalFields = { _id: true, status: true, consentToPublish: true, rightsConfirmed: true, humanReviewedAt: true, approvalRead: true };
const receivedFilter = (memoryId, ownerIds) => ({ memoryId, status: "approved", userId: db.command.nin(ownerIds) });

async function receivedCounts(posts, ownerIds, unreadOnly = false) {
  const ids = posts.filter(isPublished).map(post => post._id);
  const counts = unreadOnly ? {} : Object.fromEntries(ids.map(id => [id, 0]));
  // Group on the server so opening the panel never downloads comment bodies.
  for (let i = 0; i < ids.length; i += 50) {
    const filter = receivedFilter(db.command.in(ids.slice(i, i + 50)), ownerIds);
    if (unreadOnly) filter.postRead = false; // Historical comments have no flag.
    const result = await db.collection("memoryComments").aggregate()
      .match(filter)
      .group({ _id: "$memoryId", count: db.command.aggregate.sum(1) }).limit(50).end();
    if (!Array.isArray(result?.data)) throw new Error("留言数量读取失败");
    for (const row of result.data) counts[row._id] = row.count;
  }
  return counts;
}

const sentFilter = ownerIds => ({ status: "approved", userId: db.command.in(ownerIds) });
const replyFilter = ids => ({ status: "approved", replyToUserId: db.command.in(ids), userId: db.command.nin(ids) });
const validCommentId = id => typeof id === "string" && /^\d{13}-[a-f0-9]{32}$/.test(id);
const validPageIds = ids => Array.isArray(ids) && ids.length > 0 && ids.length <= 20 && ids.every(validCommentId);

async function publicPostsFor(batch) {
  const result = await db.collection("contributions").where({
    _id: db.command.in([...new Set(batch.map(c => c.memoryId))]),
    status: "approved", rightsConfirmed: true, consentToPublish: true
  }).limit(batch.length).get();
  if (!Array.isArray(result?.data)) throw new Error("原帖读取失败");
  return new Map(result.data.map(p => [p._id, p]));
}

async function replySummary(ownerIds, full) {
  const filter = replyFilter(ownerIds);
  if (!full) filter.replyRead = false;
  let count = 0, unread = 0;
  // Only scan this reader's small inbox, 50 references per page. For high-volume
  // accounts use an indexed summary per public post. The home badge caps at 99+.
  while (true) {
    const page = await db.collection("memoryComments").where(filter).orderBy("_id", "desc")
      .field({ _id: true, memoryId: true, replyRead: true }).limit(50).get();
    if (!Array.isArray(page?.data)) throw new Error("回复统计读取失败");
    if (!page.data.length) break;
    const posts = await publicPostsFor(page.data);
    for (const c of page.data) {
      if (!posts.has(c.memoryId)) continue;
      count++;
      if (!c.replyRead) unread++;
    }
    if (page.data.length < 50 || (!full && unread > 99)) break;
    filter._id = db.command.lt(page.data[49]._id);
  }
  return { unreadReplies: unread, ...(full ? {replyCount: count} : {}) };
}

async function readReplies(ids, ownerIds) {
  if (!validPageIds(ids))
    return { ok: false, message: "回复编号无效。" };
  const result = await db.collection("memoryComments").where({
    ...replyFilter(ownerIds), _id: db.command.in(ids), replyRead: false
  }).update({ replyRead: true });
  if (!result || result.code) throw new Error("已读状态暂未保存");
  return { ok: true };
}

async function personalCommentPage(event, ownerIds) {
  const sent = event.view === "sentComments";
  const replies = event.view === "replies";
  const { memoryId, cursor = "" } = event;
  if ((!sent && !replies && (typeof memoryId !== "string" || !/^[\w-]{1,128}$/.test(memoryId))) ||
      (cursor !== "" && !validCommentId(cursor))) {
    return { ok: false, message: "留言参数无效。" };
  }
  let filter;
  if (replies) {
    filter = replyFilter(ownerIds);
  } else if (sent) {
    filter = sentFilter(ownerIds);
  } else {
    const result = await db.collection("contributions").doc(memoryId).get();
    if (result?.code) throw new Error("投稿读取失败");
    const parent = Array.isArray(result?.data) ? result.data[0] : result?.data;
    if (!isPublished(parent) || !ownerIds.includes(parent.userId)) return { ok: false, message: "无法查看这篇投稿的留言。" };
    filter = receivedFilter(memoryId, ownerIds);
    if (event.view === "readReceived") {
      if (!validPageIds(event.ids)) return { ok: false, message: "留言编号无效。" };
      const saved = await db.collection("memoryComments").where({
        ...filter, _id: db.command.in(event.ids), postRead: false
      }).update({ postRead: true });
      if (!saved || saved.code) throw new Error("已读状态暂未保存");
      return { ok: true };
    }
  }
  if (cursor) filter._id = db.command.lt(cursor);
  const page = await db.collection("memoryComments").where(filter).orderBy("_id", "desc").limit(21).get();
  if (!Array.isArray(page?.data)) throw new Error("留言读取失败");
  const batch = page.data.slice(0, 20);
  const items = batch.map(({ _id: id, nickname, text, createdAt }) => ({ id, nickname, text, createdAt }));
  if (!sent && !replies) batch.forEach((c, i) => {
    if (c.postRead === false) items[i].unread = true;
  });
  if ((sent || replies) && batch.length) {
    const publicPosts = await publicPostsFor(batch);
    if (replies) {
      const targets = await db.collection("memoryComments").where({
        ...sentFilter(ownerIds), _id: db.command.in([...new Set(batch.map(c => c.replyToId))])
      }).limit(20).get();
      if (!Array.isArray(targets?.data)) throw new Error("对话读取失败");
      const originals = new Map(targets.data.map(c => [c._id, c]));
      const visible = batch.flatMap((c, i) => {
        const post = publicPosts.get(c.memoryId), target = originals.get(c.replyToId);
        if (!post) return [];
        return [{ ...items[i], memoryId: c.memoryId, pointName: post.pointName || "城市记忆",
          unread: !c.replyRead, excerpt: target?.memoryId === c.memoryId ? Array.from(target.text).slice(0, 64).join("") : "" }];
      });
      return { ok: true, items: visible, nextCursor: page.data.length > 20 ? batch[19]._id : null };
    }
    batch.forEach((c, i) => {
      const parent = publicPosts.get(c.memoryId);
      if (!parent) return; // Keep only the author's own comment when the original is no longer public.
      const draft = parent.collaborativeDraftAccepted === true && typeof parent.collaborativeDraft === "string" && parent.collaborativeDraft.trim();
      Object.assign(items[i], { memoryId: c.memoryId, pointName: parent.pointName || "城市记忆",
        excerpt: Array.from(draft || String(parent.originalContent || "").trim()).slice(0, 48).join("") });
    });
  }
  return { ok: true, items, nextCursor: page.data.length > 20 ? items[19].id : null };
}

exports.main = async (event = {}) => {
  try {
    const userInfo = auth.getUserInfo();
    const callerId =
      userInfo?.uid ||
      userInfo?.openId ||
      userInfo?.customUserId ||
      "";

    if (!callerId) {
      return {
        ok: false,
        code: "NOT_LOGIN",
        message: "当前没有有效登录身份"
      };
    }

    const links = await db.collection("memoryAccountLinks")
      .where({ targetUid: callerId }).limit(51).get();
    // At most 50 linked browsers per account for this small public project.
    // Raise this with cursor pagination if a real account reaches the limit.
    if (!Array.isArray(links?.data)) throw new Error("账号关联读取失败，请重试。");
    if (links.data.length > 50) throw new Error("关联浏览器较多，请联系馆员协助读取全部记录。");
    const ownerIds = [...new Set([callerId, ...(links.data || []).map(link => link.sourceUid).filter(Boolean)])];
    const unreadOnly = event.view === "unreadReplies";
    if (event.view === "readApprovals") return await readApprovals(event.ids, ownerIds);
    if (event.view === "readReplies") return await readReplies(event.ids, ownerIds);
    if (["receivedComments", "readReceived", "sentComments", "replies"].includes(event.view)) return await personalCommentPage(event, ownerIds);
    const data = [];
    for (const userId of ownerIds) {
      let cursor = "";
      while (true) {
        const filter = { userId };
        if (cursor) filter._id = db.command.gt(cursor);
        let query = db.collection("contributions").where(filter).orderBy("_id", "asc");
        if (unreadOnly) query = query.field(approvalFields);
        const page = await query.limit(100).get();
        if (!Array.isArray(page?.data)) throw new Error("投稿读取失败，请重试。");
        const rows = page.data;
        data.push(...rows);
        if (rows.length < 100) break;
        cursor = rows[rows.length - 1]._id;
      }
    }
    const notifications = {};
    if (unreadOnly || event.includeReplies === true) {
      notifications.unreadApprovals = data.filter(post => post.approvalRead !== true && recentApproval(post)).map(post => post._id);
      try { Object.assign(notifications, await replySummary(ownerIds, !unreadOnly && event.includeReceivedCounts === true)); }
      catch (error) { console.warn("Reply counts unavailable", error); }
      try { notifications.unreadReceived = await receivedCounts(data, ownerIds, true); }
      catch (error) { console.warn("Unread comments unavailable", error); }
    }
    if (unreadOnly) return { ok: true, ...notifications };
    data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    let commentCounts;
    if (event.includeReceivedCounts === true) {
      try { commentCounts = await receivedCounts(data, ownerIds); }
      catch (error) { console.warn("Received comment counts unavailable", error); commentCounts = null; }
    }
    let sentCount;
    if (event.includeSentCount === true) {
      try {
        const result = await db.collection("memoryComments").where(sentFilter(ownerIds)).count();
        if (!Number.isSafeInteger(result?.total)) throw new Error("留言数量读取失败");
        sentCount = result.total;
      } catch (error) { console.warn("Sent comment count unavailable", error); sentCount = null; }
    }
    const numbered = await numbers.decorate(db, callerId, data);
    const items = data.map((item) => ({
      id: item._id || "",
      memoryNumber: numbered.numbers[item._id] || "",
      humanReviewedAt: item.humanReviewedAt || null,
      pointId: item.pointId || "",
      pointName: item.pointName || "",
      originalContent: item.originalContent || "",
      collaborativeDraft: typeof item.collaborativeDraft === "string" ? item.collaborativeDraft : "",
      collaborativeDraftAccepted: item.collaborativeDraftAccepted === true,
      approximateTime: item.approximateTime || "",
      materialType: item.materialType || "text",
      imageCount: Number(item.imageCount) || 0,
      imageFileIds: Array.isArray(item.imageFileIds)
        ? item.imageFileIds.slice(0, 5)
        : [],
      status: item.status || "pending",
      aiReviewStatus: item.aiReviewStatus || "",
      createdAt: item.createdAt || null,
      memoryType: item.memoryType || "",
      contributionTags: Array.isArray(item.contributionTags)
        ? item.contributionTags
        : [],
      writingStyleId: item.writingStyleId || "original",
      writingStyleName: item.writingStyleName || "保持原声"
    }));

    const approvedItems = items.filter(
      (item) => item.status === "approved"
    );

    const processingItems = items.filter(
      (item) =>
        item.status === "processing" ||
        item.status === "pending"
    );

    const rejectedItems = items.filter(
      (item) => item.status === "rejected"
    );

    const approvedPointIds = [
      ...new Set(
        approvedItems
          .map((item) => item.pointId)
          .filter(Boolean)
      )
    ];

    const badges = {
      imageRecorder: approvedItems.some(
        (item) => item.imageCount > 0
      ),

      placeNameExplorer: approvedItems.some(
        (item) =>
          item.memoryType === "place_name" ||
          item.contributionTags.includes("place_name")
      ),

      oralHistorian: approvedItems.some(
        (item) =>
          item.memoryType === "oral_history" ||
          item.contributionTags.includes("oral_history")
      ),

      cityWalker: approvedPointIds.length >= 3,

      scuMemoryKeeper: Boolean(numbered.badge),

      familyMemoryKeeper: approvedItems.some(
        (item) =>
          item.writingStyleId === "childvoice" ||
          item.writingStyleName === "童言童语"
      )
    };

    return {
      ok: true,
      callerId,
      summary: {
        total: items.length,
        processing: processingItems.length,
        approved: approvedItems.length,
        rejected: rejectedItems.length,
        litPoints: approvedPointIds.length,
        isContributor: approvedItems.length > 0
      },
      badges,
      badgeNumbers: numbered.badges,
      ...notifications,
      ...(sentCount !== undefined ? {sentCount} : {}),
      ...(commentCounts !== undefined ? { receivedCounts: commentCounts } : {}),
      items
    };
  } catch (error) {
    console.error("getMyContributions failed:", error);

    return {
      ok: false,
      code:
        error?.code ||
        "GET_MY_CONTRIBUTIONS_FAILED",
      message:
        error?.message ||
        "读取个人城市记忆失败",
      items: []
    };
  }
};
