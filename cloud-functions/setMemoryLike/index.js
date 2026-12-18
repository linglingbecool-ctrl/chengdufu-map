"use strict";
const { createHash } = require("node:crypto");
const cloudbase = require("@cloudbase/node-sdk");
const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
const db = app.database();
function checked(result) {
  if (!result || result.code) fail("LIKE_FAILED", "点赞未完成，请重试。");
  return result;
}
function row(result) {
  checked(result);
  if (!("data" in result)) fail("LIKE_FAILED", "点赞未完成，请重试。");
  return Array.isArray(result.data) ? result.data[0] : result.data;
}
const receiptId = (id, uid) => createHash("sha256").update(JSON.stringify([id, uid])).digest("hex");
function fail(code, message) { throw Object.assign(new Error(message), { code }); }

// Both collections must be ADMINONLY. Never trust counts or identities from clients.
// One transaction per memory serializes votes on that memory; split counters only
// if measured contention at much higher traffic warrants the added complexity.

// Match the 50 linked browsers supported by getMyContributions. Never take a UID from the client.
async function likeOwners(uid, identity) {
  if (!uid || identity?.isAnonymous !== false) return uid ? [uid] : [];
  const result = await db.collection("memoryAccountLinks").where({ targetUid: uid }).limit(51).get();
  if (!Array.isArray(result?.data) || result.data.length > 50) throw new Error("关联账号读取未完成");
  return [...new Set([uid, ...result.data.map(r => r.sourceUid).filter(Boolean)])];
}

exports.main = async (event = {}) => {
  try {
    const identity = app.auth().getUserInfo();
    const uid = identity?.uid || identity?.openId || identity?.customUserId;
    if (!uid) fail("NOT_LOGIN", "请等待云端连接后重试。");
    const { memoryId, liked } = event;
    if (typeof memoryId !== "string" || !/^[\w-]{1,128}$/.test(memoryId) || typeof liked !== "boolean") {
      fail("INVALID_INPUT", "点赞参数无效，请刷新后重试。");
    }
    const owners = await likeOwners(uid, identity);
    let result;
    // Some supported SDK versions resolve runTransaction with void.
    await db.runTransaction(async transaction => {
      const memory = row(await transaction.collection("contributions").doc(memoryId).get());
      if (memory?.status !== "approved" || memory.consentToPublish !== true || memory.rightsConfirmed !== true) {
        fail("NOT_PUBLIC", "这条记忆暂未公开，不能点赞。");
      }
      const receipts = owners.map(owner => transaction.collection("memoryLikes").doc(receiptId(memoryId, owner)));
      const total = transaction.collection("memoryLikeTotals").doc(memoryId);
      const active = [];
      for (const ref of receipts) if (row(await ref.get())?.liked === true) active.push(ref);
      const savedTotal = row(await total.get());
      // Migrate legacy records lazily: their contribution.likeCount becomes
      // the initial total when no memoryLikeTotals row exists yet.
      const count = savedTotal ? savedTotal.count : (Number.isSafeInteger(memory?.likeCount) && memory.likeCount >= 0 ? memory.likeCount : 0);
      if (!Number.isSafeInteger(count) || count < 0 || active.length > count) {
        fail("COUNT_UNAVAILABLE", "赞数暂不可用，请稍后重试。");
      }
      if ((active.length > 0) === liked) {
        result = { likeCount: count, likedByMe: liked };
        return;
      }
      // Linking never changes totals. Only an explicit unlike clears earlier votes on the same post.
      const next = count + (liked ? 1 : -active.length);
      if (!Number.isSafeInteger(next)) fail("COUNT_UNAVAILABLE", "赞数暂不可用，请稍后重试。");
      for (const receipt of liked ? [receipts[0]] : active) checked(await receipt.set({ memoryId, liked, updatedAt: Date.now() }));
      checked(await total.set({ count: next }));
      result = { likeCount: next, likedByMe: liked };
    });
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, code: error.code || "LIKE_FAILED", message: error.code ? error.message : "点赞未完成，请重试。" };
  }
};
