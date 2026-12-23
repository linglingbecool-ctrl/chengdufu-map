const cloudbase = require("@cloudbase/node-sdk");
const { createHash } = require("node:crypto");
const receiptId = (id, uid) => createHash("sha256").update(JSON.stringify([id, uid])).digest("hex");

const app = cloudbase.init({
  env: "chengdufu-map-d4g459au02132689e"
});

const db = app.database();


// Match the 50 linked browsers supported by getMyContributions. Never take a UID from the client.
async function likeOwners(uid, identity) {
  if (!uid || identity?.isAnonymous !== false) return uid ? [uid] : [];
  const result = await db.collection("memoryAccountLinks").where({ targetUid: uid }).limit(51).get();
  if (!Array.isArray(result?.data) || result.data.length > 50) throw new Error("关联账号读取未完成");
  return [...new Set([uid, ...result.data.map(r => r.sourceUid).filter(Boolean)])];
}

async function readPage(cursor, limit, owners) {
  const result = await db
    .collection("contributions")
    .where({
      status: "approved",
      consentToPublish: true,
      rightsConfirmed: true,
      ...(cursor ? { _id: db.command.gt(cursor) } : {})
    })
    .orderBy("_id", "asc")
    .limit(limit)
    .get();

  if (!Array.isArray(result?.data)) throw new Error("公开记忆读取未完成");
  const data = result.data;
  const ids = data.map(item => item._id);
  const [totals, ...receipts] = ids.length ? await Promise.all([
    db.collection("memoryLikeTotals").where({ _id: db.command.in(ids) }).limit(100).get(),
    ...owners.map(owner => db.collection("memoryLikes")
      .where({ _id: db.command.in(ids.map(id => receiptId(id, owner))) }).limit(100).get())
  ]) : [{ data: [] }];
  if (!Array.isArray(totals?.data) || receipts.some(r => !Array.isArray(r?.data))) throw new Error("赞数读取未完成");
  // Older approved submissions may predate memoryLikeTotals. Preserve their
  // recorded likeCount until the first new vote creates the authoritative total.
  const counts = new Map(totals.data.map(item => [item._id, item.count]));
  const likedIds = new Set(receipts.flatMap(r => r.data).filter(item => item.liked === true).map(item => item.memoryId));

  const memories = data.map((item) => {
    const useCollaborativeDraft =
      item.collaborativeDraftAccepted === true &&
      typeof item.collaborativeDraft === "string" &&
      item.collaborativeDraft.trim();

    const publicContent =
      useCollaborativeDraft
        ? item.collaborativeDraft.trim()
        : String(
            item.originalContent || ""
          ).trim();

    const originalContent =
      String(
        item.originalContent || ""
      ).trim();

    return {
      id: item._id || "",
      likeCount: Number.isSafeInteger(counts.get(item._id)) && counts.get(item._id) >= 0
        ? counts.get(item._id)
        : Number.isSafeInteger(item.likeCount) && item.likeCount >= 0 ? item.likeCount : 0,
      likedByMe: likedIds.has(item._id),
      pointId: item.pointId || "",
      pointName: item.pointName || "",

      // 已获公开授权并经馆员终审的记录，作为公共档案同时展示
      // 用户真实原文与其明确采纳的协作整理稿。
      originalContent,
      collaborativeDraft:
        useCollaborativeDraft
          ? item.collaborativeDraft.trim()
          : "",
      publicContent,
      contentSource:
        useCollaborativeDraft
          ? "collaborativeDraft"
          : "originalContent",

      approximateTime: item.approximateTime || "",
      materialType: item.materialType || "text",
      coverStyle: item.coverStyle === "current" ? "current" : "map",
      memoryType: item.memoryType || "general",
      writingStyleName: item.writingStyleName || "",
      status: "approved",
      reviewStatusLabel: "馆员终审通过",
      // 公开时间只认馆员实际补录的 publishedAt，不以审核或更新时间代替。
      publishedAt:
        item.publishedAt || null,
      approvedAt: item.approvedAt || null,
      reviewedAt: item.reviewedAt || null,
      createdAt: item.createdAt || null,

      imageFileIds: Array.isArray(item.imageFileIds)
        ? item.imageFileIds.slice(0, 5)
        : [],

      imageCount: Number(item.imageCount) || 0
    };
  });
  return { memories, nextCursor: data.length === limit ? data[data.length - 1]._id : null };
}

exports.main = async (event, context) => {
  try {
    const requestedLimit = Number.isFinite(Number(event?.limit)) ? Math.floor(Number(event.limit)) : 100;
    const cursor = event?.cursor ?? "";
    if (typeof cursor !== "string" || cursor.length > 128) return { ok: false, message: "分页参数无效", memories: [] };

    const limit = Math.max(
      1,
      Math.min(requestedLimit, 100)
    );

    const identity = app.auth().getUserInfo();
    const uid = identity?.uid || identity?.openId || identity?.customUserId;
    const owners = await likeOwners(uid, identity);
    // Only the new album requests batches. Keep each database and like lookup
    // at 100 rows. Resume at the last returned ID when the feed grows.
    const pages = event?.batchPages === true && limit === 100 ? 3 : 1;
    const started = Date.now();
    const memories = [];
    let nextCursor = cursor, bytes = 0;
    for (let i = 0; i < pages; i++) {
      const page = await readPage(nextCursor, limit, owners);
      // Leave room for the response envelope and large individual stories.
      if (pages > 1) bytes += Buffer.byteLength(JSON.stringify(page.memories));
      if (i && bytes > 700 * 1024) break;
      memories.push(...page.memories);
      nextCursor = page.nextCursor;
      if (!nextCursor || bytes >= 700 * 1024 || Date.now() - started > 3500) break;
    }
    return { ok: true, count: memories.length, nextCursor, memories };
  } catch (error) {
    console.error(
      "getPublicMemories failed:",
      error
    );

    return {
      ok: false,
      message:
        error?.message ||
        "读取公开城市记忆失败",
      memories: []
    };
  }
};
