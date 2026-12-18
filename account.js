/* Email OTP uses the installed CloudBase v3 SDK. No verification code is stored. */
(() => {
  "use strict";
  const PROOF_KEY = "tuhui-memory-account-proof-v1";
  let user = null, dialog, returnFocus, verifier = null, sending = false, verifying = false, resendAt = 0;
  const app = () => window.tuhuiCloudApp;
  const signedIn = () => Boolean(user?.email || user?.phone);
  const emailAvailable = () => window.TUHUI_CONFIG?.emailLoginAvailable === true;
  const emailPaused = "邮件登录暂时停用";
  const readProof = () => {
    try { return JSON.parse(localStorage.getItem(PROOF_KEY) || "null"); } catch { return null; }
  };
  const maskPhone = phone => String(phone || "").replace(/[^0-9]/g, "").slice(-11).replace(/^(\d{3})\d{4}(\d{4})$/, "$1****$2");
  const mask = email => String(email).replace(/^(.).*@.+$/, "$1***@***");
  const accountLabel = () => user?.email ? mask(user.email).replace(/[^a-zA-Z0-9@.*_-]/g,"*") : maskPhone(user?.phone);
  function accountHint() {
    if (!signedIn()) return emailAvailable() ? "可以直接投稿。需要在其他设备查看自己的投稿时，可在这里绑定邮箱。" : "你仍可在当前浏览器投稿，在“我的记忆”查看自己的投稿。";
    if (readProof()) return "旧记忆尚待关联，请点击重试，无需重新投稿。";
    return emailAvailable() ? "其他设备使用同一邮箱登录，即可查看账号中的记忆。" : "可以继续查看账号中的记忆。退出后暂时无法通过邮件重新登录。";
  }
  const markup = (afterSubmission = false) => {
    if (!emailAvailable() && !signedIn()) {
      if (afterSubmission) return '<div data-account-note hidden></div>';
      return '<div class="memory-account-note" data-account-note><p>请用投稿时的设备和浏览器查看。</p></div>';
    }
    return `<div class="memory-account-note" data-account-note>
    <div><strong>${signedIn() ? `已登录 · ${accountLabel()}` : "让电脑和手机记住同一个你"}</strong>
    <p>${accountHint()}</p></div>
    <button type="button" class="btn ghost" data-account-open>${signedIn() ? "账号与旧记忆" : "绑定／登录"}</button></div>`;
  };
  window.tuhuiAccount = { markup, signedIn };
  function refreshNotes() {
    document.querySelectorAll("[data-account-note]").forEach(el => { el.outerHTML = markup(Boolean(el.closest("#memorySubmissionSuccess"))); });
  }
  function status(message) { dialog.querySelector("[data-account-status]").textContent = message; }
  async function refreshUser() {
    const result = await app().auth.getUser();
    if (result.error) throw result.error;
    user = result.data?.user || null;
    window.dispatchEvent(new Event("tuhui:identity"));
    refreshNotes();
  }
  async function callLink(data) {
    const response = await app().callFunction({ name: "linkMemoryAccount", data, parse: true });
    let result = response.result ?? response;
    if (typeof result === "string") result = JSON.parse(result);
    if (!result?.ok) throw Object.assign(new Error(result?.message || "旧记忆关联暂未完成，请稍后重试。"), { code: result?.code });
    return result;
  }
  async function redeem() {
    const proof = readProof();
    if (!proof) return;
    await callLink({ action: "redeem", token: proof.token });
    localStorage.removeItem(PROOF_KEY);
  }
  function changed() {
    refreshNotes();
    window.dispatchEvent(new Event("tuhui:account-changed"));
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "memory-account-dialog";
    dialog.setAttribute("aria-labelledby", "accountTitle");
    dialog.innerHTML = `<button type="button" class="memory-account-close" aria-label="关闭账号窗口" data-account-close>×</button>
      <p class="detail-kicker">MY CITY MEMORY</p><h2 id="accountTitle">${emailAvailable() ? "邮箱验证码登录" : "账号与旧记忆"}</h2>
      <p class="memory-account-intro" ${emailAvailable() ? "" : "hidden"}>请在原来投稿的电脑或手机浏览器中操作。验证后，这里的旧投稿会关联到账号；两端都投稿过，就在两端分别操作一次。无需再次投稿。</p>
      <form data-account-form>
        <label>邮箱地址<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" required placeholder="请输入邮箱地址"></label>
        <button type="button" class="memory-account-change" data-account-change hidden>更换邮箱</button>
        <label>邮箱验证码<div class="memory-account-code"><input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required placeholder="6 位验证码"><button type="button" class="btn ghost" data-account-send>获取验证码</button></div></label>
        <p class="memory-account-fine">点击登录即将本浏览器的旧投稿关联到该邮箱。重复投稿会完整保留，由馆员核实处理。邮箱不会公开展示。</p>
        <button class="btn primary" type="submit" data-account-submit disabled>登录并关联旧记忆</button>
      </form>
      <div data-account-manage hidden><p data-account-current></p><button type="button" class="btn primary" data-account-retry>重试关联旧记忆</button><button type="button" class="btn ghost" data-account-signout>退出当前账号</button></div>
      <p class="memory-account-status" data-account-status role="status" aria-live="polite"></p>`;
    document.body.append(dialog);
    dialog.addEventListener("keydown", e => { e.stopPropagation(); });
    dialog.addEventListener("close", () => {
      const fallback = [...document.querySelectorAll("[data-account-open]")].find(el => el.getClientRects().length);
      (returnFocus?.isConnected ? returnFocus : fallback)?.focus();
    });
    dialog.addEventListener("cancel", e => { if (sending || verifying) e.preventDefault(); });
    dialog.querySelector("[data-account-close]").onclick = () => { if (!sending && !verifying) dialog.close(); };
    dialog.querySelector("[data-account-send]").onclick = sendCode;
    dialog.querySelector("[data-account-change]").onclick = () => {
      if (sending || verifying) return;
      verifier = null;
      dialog.querySelector('[name="email"]').readOnly = false;
      dialog.querySelector('[name="email"]').focus();
      dialog.querySelector('[name="code"]').value = "";
      dialog.querySelector("[data-account-submit]").disabled = true;
      dialog.querySelector("[data-account-change]").hidden = true;
      status("请填写新的邮箱，并重新获取验证码。");
    };
    dialog.querySelector("[data-account-form]").onsubmit = verifyCode;
    dialog.querySelector("[data-account-retry]").onclick = retryLink;
    dialog.querySelector("[data-account-signout]").onclick = signOut;
    setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      const button = dialog.querySelector("[data-account-send]");
      button.disabled = sending || verifying || remaining > 0;
      button.textContent = remaining ? `${remaining} 秒后重发` : sending ? "正在发送…" : "获取验证码";
    }, 500);
  }
  function showMode() {
    const logged = signedIn();
    dialog.querySelector("[data-account-form]").hidden = logged || !emailAvailable();
    dialog.querySelector("[data-account-manage]").hidden = !logged;
    dialog.querySelector("[data-account-current]").textContent = logged ? `当前账号：${accountLabel()}` : "";
    dialog.querySelector("[data-account-retry]").hidden = !readProof();
    dialog.querySelector("[data-account-signout]").disabled = Boolean(readProof()) || Boolean(user?.phone && !user?.email && !window.TUHUI_CONFIG?.smsLoginAvailable);
  }
  async function open(trigger) {
    if (document.querySelector("#contributionSubmit")?.textContent.includes("正在提交")) return;
    ensureDialog();
    showMode();
    returnFocus = trigger;
    if (!dialog.open) dialog.showModal();
    status("正在核对登录状态…");
    try {
      if (!app()?.auth?.getUser) throw new Error("账号服务尚未连接，请稍后重试。");
      await refreshUser(); showMode();
      status(signedIn() || !emailAvailable() ? accountHint() : "");
    } catch { status("账号服务暂时无法连接，请稍后重试。"); }
  }
  function failure(error, stage) {
    const message = String(error?.message || "");
    if (["CURATOR_ACCOUNT", "NOT_ANONYMOUS", "PHONE_REQUIRED", "PHONE_MISMATCH", "PROOF_MISMATCH", "PROOF_EXPIRED", "PROOF_NOT_FOUND", "NOT_LOGIN"].includes(error?.code)) return message;
    if (stage === "prepare") return "未能保存本浏览器的旧记忆关联凭据，尚未请求邮件。请在原投稿浏览器中重试。";
    if (stage === "send") {
      if (error?.category === "PROVIDER_NOT_ENABLED" || /email sender does not config|邮件.*(未配置|未开通|未启用)|login_type_disabled/i.test(message)) return "网站的邮件登录服务尚未开通或配置完成，请联系馆员。关闭此窗口即可继续投稿。";
      if (error?.category === "RATE_LIMITED" || /too.*(many|frequent)|rate.?limit|频繁/i.test(message)) return "邮件发送过于频繁，请稍后再试。";
      if (/quota|balance|欠费|额度|资源包/i.test(message)) return "网站邮件额度不足，请联系馆员。关闭此窗口即可继续投稿。";
      return "邮件发送请求未能确认。请稍后重试，或关闭此窗口继续投稿。";
    }
    if (stage === "verify" && (["VERIFICATION_FAILED", "INVALID_CREDENTIALS"].includes(error?.category) || /invalid.*(code|token)|验证码|verification.*(invalid|expired)/i.test(message))) return "验证码不正确或已过期，请核对后重试。";
    return "暂未完成，请稍后重试。旧投稿仍保留，不需要再投稿。";
  }
  async function sendCode() {
    if (!emailAvailable()) { status(emailPaused); return; }
    if (sending || verifying || Date.now() < resendAt) return;
    const emailInput = dialog.querySelector('[name="email"]');
    emailInput.value = emailInput.value.trim();
    if (!emailInput.reportValidity()) return;
    const email = emailInput.value.trim().toLowerCase();
    let stage = "prepare";
    sending = true;
    dialog.querySelector("[data-account-send]").disabled = true;
    dialog.querySelector("[data-account-submit]").disabled = true;
    emailInput.readOnly = true;
    status("正在保存旧记忆的关联凭据…");
    try {
      await refreshUser();
      if (signedIn()) { showMode(); throw new Error("当前已登录，请查看账号状态。"); }
      let proof = readProof();
      if (!proof || proof.sourceUid !== user?.id) {
        proof = { token: [...crypto.getRandomValues(new Uint8Array(32))].map(n => n.toString(16).padStart(2, "0")).join(""), sourceUid: user?.id };
      }
      // Persist before any login can replace the anonymous session. If storage
      // is unavailable, stop before sending an email or changing the identity.
      localStorage.setItem(PROOF_KEY, JSON.stringify(proof));
      try { await callLink({ action: "prepare", token: proof.token, email }); }
      catch (error) {
        if (error.code !== "ALREADY_LINKED") throw error;
        localStorage.removeItem(PROOF_KEY);
      }
      stage = "send";
      status("正在请求邮箱验证码…");
      const result = await app().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (result.error) throw result.error;
      if (typeof result.data?.verifyOtp !== "function") throw new Error("验证码服务未返回验证入口。");
      verifier = result.data.verifyOtp;
      dialog.querySelector("[data-account-change]").hidden = false;
      resendAt = Date.now() + 60000;
      status(`已为 ${mask(email)} 请求邮件。请查看邮箱和垃圾邮件文件夹，60 秒后可重发。`);
      dialog.querySelector("[data-account-submit]").disabled = false;
      dialog.querySelector('[name="code"]').focus();
    } catch (error) {
      emailInput.readOnly = Boolean(verifier);
      dialog.querySelector("[data-account-submit]").disabled = !verifier;
      status(failure(error, stage));
    }
    finally { sending = false; }
  }
  async function verifyCode(event) {
    event.preventDefault();
    if (!verifier || verifying || sending) return;
    verifying = true;
    const button = dialog.querySelector("[data-account-submit]");
    button.disabled = true; status("正在验证并关联旧记忆…");
    try {
      const result = await verifier({ token: dialog.querySelector('[name="code"]').value.trim() });
      if (result.error) throw result.error;
      verifier = null;
      await refreshUser();
      if (!user?.email) throw new Error("登录状态尚未更新");
      await redeem();
      status("登录成功，旧记忆已关联。另一台设备使用同一邮箱登录即可查看。重复投稿仍然保留。");
    } catch (error) { status(signedIn() ? "登录成功，旧记忆尚未关联完成。请点击“重试关联旧记忆”，无需再次投稿。" : failure(error, "verify")); }
    finally { verifying = false; button.disabled = !verifier; showMode(); if (signedIn()) changed(); }
  }
  async function retryLink() {
    if (verifying) return;
    verifying = true; status("正在关联旧记忆…");
    try { await refreshUser(); await redeem(); status("旧记忆已关联，可以在“我的记忆”查看。重复投稿全部保留。"); }
    catch (error) { status(failure(error)); }
    finally { verifying = false; showMode(); if (signedIn()) changed(); }
  }
  async function signOut() {
    if (verifying || readProof()) return;
    verifying = true;
    try {
      const result = await app().auth.signOut();
      if (result.error) throw result.error;
      user = null; changed();
      const anonymous = await app().auth.signInAnonymously();
      if (anonymous.error) throw anonymous.error;
      await refreshUser(); verifier = null;
      dialog.querySelector("[data-account-form]").reset();
      dialog.querySelector('[name="email"]').readOnly = false;
      status("已退出。账号中的投稿仍然保留。");
    } catch { status("退出或重新连接暂未完成，请刷新页面重试。"); }
    finally { verifying = false; showMode(); if (signedIn()) changed(); }
  }
  document.addEventListener("click", e => {
    const trigger = e.target.closest("[data-account-open]");
    if (trigger) open(trigger);
  });
  document.addEventListener("keydown", e => {
    if (dialog?.open && e.key === "Escape") {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!sending && !verifying) dialog.close();
    }
  }, true);
  window.addEventListener("tuhui:cloud-ready", async e => {
    if (!e.detail?.ready) return;
    try { await refreshUser(); } catch { /* Existing reading remains available. */ }
  });
})();
