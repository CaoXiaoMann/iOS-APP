
/* 后台日活排除助理流量（2026-12-14 用户定）：助理出口 IP 每请求轮换，
   实测落在 104.29.192.0/20 池内，单 IP 排除无效，按出口池排除；
   另排除脚本/自动化 UA（curl、python、冒烟探针等），真实浏览器用户不受影响。
   可用 env.EXCLUDED_PRESENCE_CIDRS（逗号分隔 CIDR）覆盖默认池。 */
const ASSISTANT_EGRESS_CIDRS = ["104.29.192.0/20", "2606:54c0::/29"];
const ipv4ToInt = (ip) => {
  const p = String(ip || "").trim().split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const s of p) {
    if (!/^\d{1,3}$/.test(s)) return null;
    const v = Number(s);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
};
const ipv6ToBigInt = (ip) => {
  let s = String(ip || "").trim().toLowerCase();
  if (!s.includes(":")) return null;
  if (s.includes(".")) { /* ::ffff:1.2.3.4 形式 */
    const idx = s.lastIndexOf(":");
    const v4 = ipv4ToInt(s.slice(idx + 1));
    if (v4 === null) return null;
    s = s.slice(0, idx + 1) + ((v4 >>> 16) & 0xffff).toString(16) + ":" + (v4 & 0xffff).toString(16);
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (halves.length === 1 && head.length !== 8) return null;
  if (head.length + tail.length > 8) return null;
  const groups = [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail];
  let n = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    n = (n << 16n) + BigInt(parseInt(g, 16));
  }
  return n;
};
const ipInCidr = (ip, cidr) => {
  const [base, bitsStr] = String(cidr || "").split("/");
  const bits = Number(bitsStr);
  if (!Number.isInteger(bits) || bits < 0) return false;
  if (String(ip).includes(":") || String(base).includes(":")) {
    const a = ipv6ToBigInt(ip), b = ipv6ToBigInt(base);
    if (a === null || b === null || bits > 128) return false;
    if (bits === 0) return true;
    const shift = BigInt(128 - bits);
    return (a >> shift) === (b >> shift);
  }
  const a = ipv4ToInt(ip), b = ipv4ToInt(base);
  if (a === null || b === null || bits > 32) return false;
  if (bits === 0) return true;
  const mask = (0xffffffff << (32 - bits)) >>> 0;
  return (a & mask) === (b & mask);
};
const excludedCidrs = (env) => String(env.EXCLUDED_PRESENCE_CIDRS || "")
  .split(",").map(s => s.trim()).filter(Boolean).length
  ? String(env.EXCLUDED_PRESENCE_CIDRS).split(",").map(s => s.trim()).filter(Boolean)
  : ASSISTANT_EGRESS_CIDRS;
const isAssistantPresence = (env, ip, ua, viaProxy) => {
  const u = String(ua || "").trim();
  /* 空 UA 只排除直连请求；经同地址代理（带有效密钥）的真实用户即使
     UA 被代理丢掉也不误排除（2026-12-15 修：代理未透传 UA 致全站停计）。
     脚本 UA 与助理出口 CIDR 仍照常排除。 */
  if (!u) return !viaProxy;
  if (/curl|wget|python|urllib|requests|httpx|aiohttp|node-fetch|axios|go-http|java\/|libwww|scrapy|headless|taiyu-admin|smoke|bot|crawler|spider/i.test(u)) return true;
  return excludedCidrs(env).some(c => ipInCidr(ip, c));
};
const presenceIpHash = async (env, ip) => {
  const buf = await crypto.subtle.digest("SHA-256",
    new TextEncoder().encode((env.PRESENCE_HASH_SALT || "taiyu-presence") + ":" + ip));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
};

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    const json = (obj, status) => new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);

    /* 后台总览第一期（2026-12-14 日活留存）：只读，管理员令牌校验。
       未配 ADMIN_OVERVIEW_TOKEN 时如实 503，不公开暴露统计。 */
    if (url.pathname === "/admin/overview" && request.method === "GET") {
      if (!env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "admin overview not configured" }, 503);
      if (request.headers.get("x-admin-token") !== env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "forbidden" }, 403);
      try {
        const stub = env.PRESENCE.get(env.PRESENCE.idFromName("site"));
        const r = await stub.fetch(new Request("https://internal/admin-overview"));
        const data = await r.json();
        /* 今日反馈/纠错数：KV 键以 ISO 时间开头，按北京时间日期过滤；
           context=全站 为意见反馈，其余为单词纠错。累计数数全部报告键。 */
        let feedbackToday = null, correctionToday = null, opinionToday = null, feedbackTotal = null;
        try {
          const day = data.day;
          const startUtc = new Date(day + "T00:00:00+08:00").toISOString();
          const endUtc = new Date(new Date(day + "T00:00:00+08:00").getTime() + 86400000).toISOString();
          feedbackToday = 0; correctionToday = 0; opinionToday = 0; feedbackTotal = 0;
          let cursor;
          for (let i = 0; i < 20; i++) {
            const page = await env.FEEDBACK.list({ cursor, limit: 1000 });
            for (const k of page.keys) {
              if (k.name.startsWith("meta:") || k.name.startsWith("img:")) continue;
              feedbackTotal++;
              if (k.name >= startUtc && k.name < endUtc) {
                feedbackToday++;
                let ctx = "";
                try { const rec = await env.FEEDBACK.get(k.name, "json"); ctx = (rec && rec.context) || ""; } catch (e) {}
                if (ctx === "全站") opinionToday++; else correctionToday++;
              }
            }
            if (page.list_complete || !page.cursor) break;
            cursor = page.cursor;
          }
        } catch (e) { feedbackToday = null; correctionToday = null; opinionToday = null; feedbackTotal = null; }
        return json({ ok: true, env: "formal", ...data, feedback_today: feedbackToday,
          correction_today: correctionToday, opinion_today: opinionToday, feedback_total: feedbackTotal,
          feedback_unprocessed: null, feedback_note: "正式反馈无状态字段，未处理数待状态流转上线",
          subscriptions: { connected: false, note: "Apple 订阅未联调，不显示假数" } });
      } catch (e) { return json({ ok: false, error: "overview unavailable" }, 500); }
    }
    /* 一次性回溯清理：删掉已计入的助理出口池日活/在线行（管理员令牌校验）。
       按排除 CIDR 逐 IP 算哈希（与心跳同一盐）交 DO 删除，返回删除行数。 */
    if (url.pathname === "/admin/cleanup-assistant" && request.method === "POST") {
      if (!env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "admin overview not configured" }, 503);
      if (request.headers.get("x-admin-token") !== env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "forbidden" }, 403);
      try {
        const hashes = [];
        try { const d = await request.json();
          if (Array.isArray(d.hashes)) hashes.push(...d.hashes.filter(h => /^[0-9a-f]{32}$/.test(h)));
        } catch (e) {}
        for (const cidr of excludedCidrs(env)) {
          const [base, bitsStr] = cidr.split("/");
          const bits = Number(bitsStr), baseInt = ipv4ToInt(base);
          if (baseInt === null || !Number.isInteger(bits) || bits < 16 || bits > 32) continue;
          const mask = bits === 0 ? 0 : ((0xffffffff << (32 - bits)) >>> 0);
          const start = (baseInt & mask) >>> 0, count = 2 ** (32 - bits);
          for (let i = 0; i < count; i++) {
            const n = (start + i) >>> 0;
            const ip = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
            hashes.push(await presenceIpHash(env, ip));
          }
        }
        const stub = env.PRESENCE.get(env.PRESENCE.idFromName("site"));
        const r = await stub.fetch(new Request("https://internal/delete-ip-hashes", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hashes }),
        }));
        const data = await r.json();
        return json({ ok: true, excluded_cidrs: excludedCidrs(env), hashes_checked: hashes.length, ...data });
      } catch (e) { return json({ ok: false, error: "cleanup unavailable" }, 500); }
    }
    if (url.pathname === "/admin/daily-rows" && request.method === "GET") {
      if (!env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "admin overview not configured" }, 503);
      if (request.headers.get("x-admin-token") !== env.ADMIN_OVERVIEW_TOKEN) return json({ ok: false, error: "forbidden" }, 403);
      const stub = env.PRESENCE.get(env.PRESENCE.idFromName("site"));
      const r = await stub.fetch(new Request("https://internal/admin-daily-rows"));
      return json(await r.json());
    }
    if (url.pathname === "/presence") {
      try {
        const ip = (env.PROXY_SECRET && request.headers.get("x-taiyu-proxy") === env.PROXY_SECRET)
          ? (request.headers.get("x-real-client-ip") || "unknown")
          : (request.headers.get("CF-Connecting-IP") || "unknown");
        if (env.PRESENCE_LIMITER && typeof env.PRESENCE_LIMITER.limit === "function") {
          const { success } = await env.PRESENCE_LIMITER.limit({ key: "presence:" + ip });
          if (!success) return new Response(JSON.stringify({ ok: false, error: "rate limited" }),
            { status: 429, headers: { ...cors, "Content-Type": "application/json" } });
        }
      } catch (e) { /* 限流设施异常时放行，不拖垮在线人数 */ }
      try {
        const stub = env.PRESENCE.get(env.PRESENCE.idFromName("site"));
        /* 在线人数 IP 去重（2026-12-14 用户定）：同 IP 多页面算 1 人。
           只传 IP 的 SHA-256 哈希给 DO，不存明文 IP；unknown 时传空走 sid 兜底。 */
        let ipHash = "", excluded = false;
        try {
          const viaProxy = !!(env.PROXY_SECRET && request.headers.get("x-taiyu-proxy") === env.PROXY_SECRET);
          const ip2 = viaProxy
            ? (request.headers.get("x-real-client-ip") || "unknown")
            : (request.headers.get("CF-Connecting-IP") || "unknown");
          excluded = isAssistantPresence(env, ip2, request.headers.get("User-Agent"), viaProxy);
          if (!excluded && ip2 && ip2 !== "unknown") ipHash = await presenceIpHash(env, ip2);
        } catch (e) { ipHash = ""; }
        const fwd = new Request(request);
        fwd.headers.set("x-presence-ip-hash", ipHash);
        fwd.headers.set("x-presence-excluded", excluded ? "1" : "0");
        const r = await stub.fetch(fwd);
        const body = await r.text();
        return new Response(body, { headers: { ...cors, "Content-Type": "application/json" } });
      } catch (e) {
        console.error("presence error:", e);
        return new Response(JSON.stringify({ error: "presence unavailable" }),
          { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
      }
    }
    /* 安全限流（2026-12-12）：按来源 IP + 路由计数，绑定缺失/异常时放行，
       避免限流设施故障拖垮反馈与发音。阈值见 cf_presence_setup.py 绑定。 */
    const clientIp = (env.PROXY_SECRET && request.headers.get("x-taiyu-proxy") === env.PROXY_SECRET)
      ? (request.headers.get("x-real-client-ip") || "unknown")
      : (request.headers.get("CF-Connecting-IP") || "unknown"); /* 同地址代理透传真实IP（Z43） */
    const rateLimited = async (binding, route) => {
      try {
        if (!binding || typeof binding.limit !== "function") return false;
        const { success } = await binding.limit({ key: route + ":" + clientIp });
        return !success;
      } catch { return false; }
    };
    if (request.method === "GET" && url.pathname === "/tts") {
      if (await rateLimited(env.TTS_LIMITER, "tts")) return json({ ok: false, error: "rate limited" }, 429);
      const q = (url.searchParams.get("q") || "").slice(0, 200);
      if (!q) return json({ ok: false, error: "no q" }, 400);
      const g = "https://translate.google.com/translate_tts?ie=UTF-8&tl=th-TH&client=tw-ob&q=" + encodeURIComponent(q);
      const r = await fetch(g, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!r.ok) return new Response("tts upstream failed", { status: 502, headers: cors });
      const buf = await r.arrayBuffer();
      return new Response(buf, { headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" } });
    }
    if (request.method !== "POST") return new Response("not found", { status: 404, headers: cors });
    if (await rateLimited(env.FEEDBACK_LIMITER, "feedback")) return json({ ok: false, error: "rate limited" }, 429);
    /* 请求体上限 2MB：3 张截图 base64 约 1.6MB + 字段足够；先看声明长度，
       再按实际文本长度兜底（分块传输无 Content-Length 时）。 */
    const declaredLen = parseInt(request.headers.get("Content-Length") || "0", 10);
    if (declaredLen > 2000000) return json({ ok: false, error: "body too large" }, 413);
    let data;
    try {
      const text = await request.text();
      if (text.length > 2000000) return json({ ok: false, error: "body too large" }, 413);
      data = JSON.parse(text);
    } catch { return json({ ok: false, error: "bad json" }, 400); }
    const cats = ["拼写错误", "释义错误", "音频错误", "例句错误", "拆分错误", "声调错误", "显示问题", "其他"];
    const clean = (v, n) => String(v == null ? "" : v).slice(0, n);
    const rawCats = Array.isArray(data.categories) ? data.categories
      : String(data.category || "").split(/[、,，]/);
    const picked = cats.filter(c => rawCats.includes(c));
    const rec = {
      word: clean(data.word, 100),
      roman: clean(data.roman, 100),
      mean: clean(data.mean, 200),
      category: picked.length ? picked.join("、") : "其他",
      note: clean(data.note, 1000),
      context: clean(data.context, 50),
      ts: new Date().toISOString(),
    };
    if (!rec.word) return json({ ok: false, error: "no word" }, 400);
    /* 截图（2026-12-10）：前端压缩后以 data URL 随反馈提交，最多 3 张、
       单张解码后 ≤400KB（前端目标约 200KB，服务端留一倍余量），只收 jpeg/png/webp。
       存 KV 键 img:{编号}:{序号}，值是 JSON 引号包裹的 data URL（查看脚本按 JSON 读）；
       记录里只记 images 张数。清理口径：反馈处理完后删对应 img: 键释放空间
       （cf_feedback_list.py --clean-images 编号），不无限攒。 */
    const rawImgs = Array.isArray(data.images) ? data.images : [];
    if (rawImgs.length > 3) return json({ ok: false, error: "too many images" }, 400);
    const imgs = [];
    for (const s of rawImgs) {
      const m = typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s);
      if (!m) return json({ ok: false, error: "bad image" }, 400);
      if (Math.floor(m[2].length * 3 / 4) > 400 * 1024) return json({ ok: false, error: "image too large" }, 413);
      imgs.push(s);
    }
    rec.images = imgs.length;
    /* 编号（2026-12-08 23:55 用户定）：KV 计数器 meta:next_no 发顺序号，
       存进记录的 no 字段（整数），响应 JSON 回带 no；前端与对账按「No.N」呈现。
       编号一旦分配永不变更、不复用；【自测】探针不经此通道回填、不占号。 */
    let kvNo = parseInt(await env.FEEDBACK.get("meta:next_no"), 10);
    if (!Number.isFinite(kvNo) || kvNo < 1) kvNo = 1;
    let no = kvNo;
    try {
      if (env.PRESENCE) {
        const stub = env.PRESENCE.get(env.PRESENCE.idFromName("site"));
        const seqRes = await stub.fetch(new Request("https://internal/next-no", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seed: kvNo }),
        }));
        const seqData = await seqRes.json();
        if (seqData && Number.isFinite(seqData.no) && seqData.no >= 1) no = seqData.no;
      }
    } catch (e) { /* DO 不可用时回退 KV */ }
    rec.no = no;
    await env.FEEDBACK.put("meta:next_no", String(Math.max(kvNo, no) + 1));
    const key = rec.ts + "-" + Math.random().toString(36).slice(2, 8);
    await env.FEEDBACK.put(key, JSON.stringify(rec));
    for (let i = 0; i < imgs.length; i++) {
      await env.FEEDBACK.put("img:" + no + ":" + i, JSON.stringify(imgs[i]));
    }
    return json({ ok: true, no, images: imgs.length });
  }
}

export class PresenceRoom {
  constructor(state, env) {
    this.state = state;
    try {
      state.storage.sql.exec("CREATE TABLE IF NOT EXISTS pres (sid TEXT PRIMARY KEY, ts INTEGER)");
      try { state.storage.sql.exec("ALTER TABLE pres ADD COLUMN ip_hash TEXT"); } catch (e) { /* 已有列 */ }
      state.storage.sql.exec("CREATE TABLE IF NOT EXISTS seq (k TEXT PRIMARY KEY, v INTEGER)");
      /* 日活留存（2026-12-14）：按北京时间日期 + IP 哈希去重，只存哈希。
         active_seconds 在线时长（2026-12-14 补）：前端前台每 30 秒一拍心跳，
         按拍累计，见下方 POST 分支口径。 */
      state.storage.sql.exec("CREATE TABLE IF NOT EXISTS daily_active (day TEXT NOT NULL, ip_hash TEXT NOT NULL, first_seen INTEGER, last_seen INTEGER, active_seconds INTEGER DEFAULT 0, PRIMARY KEY (day, ip_hash))");
      try { state.storage.sql.exec("ALTER TABLE daily_active ADD COLUMN active_seconds INTEGER DEFAULT 0"); } catch (e) { /* 已有列 */ }
    }
    catch (e) { console.error("PresenceRoom init error:", e); this._ctorError = true; }
  }
  async fetch(request) {
   try { return await this._fetch(request); } catch (e) {
     console.error("PresenceRoom error:", e);
     return new Response(JSON.stringify({ error: "presence unavailable" }),
       { status: 500, headers: { "Content-Type": "application/json" } });
   }
  }
  async _fetch(request) {
    if (this._ctorError) return new Response(JSON.stringify({ error: "presence unavailable" }),
      { status: 500, headers: { "Content-Type": "application/json" } });
    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === "/next-no" && request.method === "POST") {
      let seed = 1;
      try { const d = await request.json(); if (Number.isFinite(d.seed) && d.seed >= 1) seed = Math.floor(d.seed); } catch (e) {}
      const cur = this.state.storage.sql.exec("SELECT v FROM seq WHERE k = 'feedback'").toArray();
      const nextVal = cur.length ? Math.max(cur[0].v + 1, seed) : seed;
      this.state.storage.sql.exec(
        "INSERT INTO seq (k, v) VALUES ('feedback', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1",
        nextVal
      );
      return new Response(JSON.stringify({ no: nextVal }), { headers: { "Content-Type": "application/json" } });
    }
    if (reqUrl.pathname === "/delete-ip-hashes" && request.method === "POST") {
      let hashes = [];
      try { const d = await request.json(); if (Array.isArray(d.hashes)) hashes = d.hashes.filter(h => /^[0-9a-f]{32}$/.test(h)); } catch (e) {}
      let deletedDaily = 0, deletedPres = 0;
      try {
        for (let i = 0; i < hashes.length; i += 100) {
          const chunk = hashes.slice(i, i + 100);
          const ph = chunk.map((_, j) => "?" + (j + 1)).join(","); /* DO SQLite 用 ?N 占位 */
          const beforeD = this.state.storage.sql.exec(
            `SELECT COUNT(*) AS n FROM daily_active WHERE ip_hash IN (${ph})`, ...chunk).toArray()[0].n;
          const beforeP = this.state.storage.sql.exec(
            `SELECT COUNT(*) AS n FROM pres WHERE ip_hash IN (${ph})`, ...chunk).toArray()[0].n;
          if (beforeD) this.state.storage.sql.exec(`DELETE FROM daily_active WHERE ip_hash IN (${ph})`, ...chunk);
          if (beforeP) this.state.storage.sql.exec(`DELETE FROM pres WHERE ip_hash IN (${ph})`, ...chunk);
          deletedDaily += beforeD; deletedPres += beforeP;
        }
      } catch (e) {
        return new Response(JSON.stringify({ error: "delete failed", detail: String(e && e.message || e).slice(0, 200) }),
          { status: 500, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ deleted_daily_active: deletedDaily, deleted_pres: deletedPres }),
        { headers: { "Content-Type": "application/json" } });
    }
    const now = Date.now();
    const dayKey = (ts) => new Date(ts + 8 * 3600000).toISOString().slice(0, 10); /* Asia/Shanghai */
    if (reqUrl.pathname === "/admin-daily-rows" && request.method === "GET") {
      const rows = this.state.storage.sql.exec(
        "SELECT day, ip_hash, first_seen, last_seen, active_seconds FROM daily_active ORDER BY day, first_seen").toArray();
      return new Response(JSON.stringify({ rows }), { headers: { "Content-Type": "application/json" } });
    }
    if (reqUrl.pathname === "/admin-overview" && request.method === "GET") {
      const today = dayKey(now), yesterday = dayKey(now - 86400000);
      const dau = (d) => this.state.storage.sql.exec("SELECT COUNT(*) AS n FROM daily_active WHERE day = ?1", d).toArray()[0].n;
      /* 在线时长汇总：总秒数 / 人均秒数（按当日 IP 去重人数）/ 单人最长。 */
      const duration = (d) => {
        const r = this.state.storage.sql.exec(
          "SELECT COUNT(*) AS users, COALESCE(SUM(COALESCE(active_seconds, 0)), 0) AS total, COALESCE(MAX(COALESCE(active_seconds, 0)), 0) AS max_s FROM daily_active WHERE day = ?1", d).toArray()[0];
        return { users: r.users, total_seconds: r.total,
          avg_seconds: r.users ? Math.round(r.total / r.users) : 0, max_seconds: r.max_s };
      };
      const trend = (days) => {
        const from = dayKey(now - (days - 1) * 86400000);
        const rows = this.state.storage.sql.exec(
          "SELECT day, COUNT(*) AS dau_ip, COALESCE(SUM(COALESCE(active_seconds, 0)), 0) AS total_s FROM daily_active WHERE day >= ?1 GROUP BY day ORDER BY day ASC", from).toArray();
        const map = Object.fromEntries(rows.map(r => [r.day, r]));
        return Array.from({ length: days }, (_, i) => {
          const d = dayKey(now - (days - 1 - i) * 86400000);
          const r = map[d];
          return { day: d, dau_ip: r ? r.dau_ip : 0,
            duration_total_seconds: r ? r.total_s : 0,
            duration_avg_seconds: r && r.dau_ip ? Math.round(r.total_s / r.dau_ip) : 0 };
        });
      };
      this.state.storage.sql.exec("DELETE FROM pres WHERE ts < ?1", now - 120000);
      const online = this.state.storage.sql.exec(
        "SELECT COUNT(DISTINCT COALESCE(NULLIF(ip_hash, ''), sid)) AS n FROM pres").toArray()[0].n;
      return new Response(JSON.stringify({
        day: today, timezone: "Asia/Shanghai", online,
        dau_today_ip: dau(today), dau_yesterday_ip: dau(yesterday),
        duration_today: duration(today), duration_yesterday: duration(yesterday),
        trend_7d: trend(7), trend_30d: trend(30),
        note: "日活与在线时长按 IP 哈希去重；同 NAT 多人合并算 1 人；无 IP 不计；助理出口 IP 池与脚本/自动化 UA 已排除不计（2026-12-14 用户定）；时长按前台 30 秒心跳累计，2026-12-14 晚补上后开始计，此前无法回补",
      }), { headers: { "Content-Type": "application/json" } });
    }
    const WIN = 120000; /* 2 分钟无心跳即掉线（方案草稿定版） */
    if (request.method === "POST" && request.headers.get("x-presence-excluded") !== "1") {
      let sid = "";
      try { const d = await request.json(); sid = String(d.sid || "").slice(0, 64); } catch (e) {}
      const ipHash = String(request.headers.get("x-presence-ip-hash") || "").slice(0, 32);
      const presKey = sid || ipHash;
      if (presKey) {
        this.state.storage.sql.exec(
          "INSERT INTO pres (sid, ts, ip_hash) VALUES (?1, ?2, ?3) ON CONFLICT(sid) DO UPDATE SET ts = ?2, ip_hash = ?3",
          presKey, now, ipHash || null);
      }
      if (ipHash) {
        /* 在线时长累计口径：前端只在前台每 30 秒发一拍。
           首拍记 30 秒；与上一拍间隔 ≤90 秒记 min(间隔, 30) 秒
           （多页面同 IP 拍子交错，间隔变小，总和仍约等于墙钟时长，不翻倍）；
           间隔 >90 秒视为新一段打开，记 30 秒，中间离开的时间不算。 */
        const day = dayKey(now);
        const prev = this.state.storage.sql.exec(
          "SELECT last_seen FROM daily_active WHERE day = ?1 AND ip_hash = ?2", day, ipHash).toArray();
        let add = 30;
        if (prev.length && prev[0].last_seen) {
          const gap = now - prev[0].last_seen;
          add = gap <= 90000 ? Math.min(Math.round(gap / 1000), 30) : 30;
          if (add < 0) add = 0;
        }
        this.state.storage.sql.exec(
          "INSERT INTO daily_active (day, ip_hash, first_seen, last_seen, active_seconds) VALUES (?1, ?2, ?3, ?3, ?4) ON CONFLICT(day, ip_hash) DO UPDATE SET last_seen = ?3, active_seconds = COALESCE(active_seconds, 0) + ?4",
          day, ipHash, now, add);
      }
    }
    this.state.storage.sql.exec("DELETE FROM pres WHERE ts < ?1", now - WIN);
    /* IP 去重计数：同 ip_hash 只算 1 人；无哈希（unknown/旧行）按 sid 兜底。 */
    const rows = this.state.storage.sql.exec(
      "SELECT COUNT(DISTINCT COALESCE(NULLIF(ip_hash, ''), sid)) AS n FROM pres").toArray();
    return new Response(JSON.stringify({ ok: true, online: rows[0].n, online_count: rows[0].n, dedupe: "ip", ts: now }),
      { headers: { "Content-Type": "application/json" } });
  }
}
