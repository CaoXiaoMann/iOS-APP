/* 泰语站同地址接口代理（2026-12-13 正式版 Z43，免费方案）：
   纠错/意见反馈/在线人数/联网发音改走 taiyu-cards.pages.dev/api/*，
   不再直连 workers.dev（大陆没 VPN 时 workers.dev 经常连不上，
   网站能打开就能提交）。_routes.json 只把 /api/* 交给本 Worker，
   其余静态资源与 _headers 照常。代理到现有 taiyu-feedback Worker，
   带密钥头透传真实 IP，上游限流按真实 IP 计，不被绕过也不误伤。 */
const UPSTREAM = "https://taiyu-feedback.wangdelei1997.workers.dev";
const ROUTES = { "/api/feedback": "/", "/api/presence": "/presence", "/api/tts": "/tts" };
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = ROUTES[url.pathname];
    if (!target) return env.ASSETS.fetch(request);
    const headers = new Headers();
    const ct = request.headers.get("Content-Type");
    if (ct) headers.set("Content-Type", ct);
    /* 透传真实 UA（2026-12-15 修在线统计）：上游靠 UA 排除脚本/助理流量，
       不透传则真实浏览器/App 心跳 UA 为空被误排除，在线/日活/时长全停计。 */
    const ua = request.headers.get("User-Agent");
    if (ua) headers.set("User-Agent", ua);
    headers.set("x-taiyu-proxy", env.PROXY_SECRET || "");
    headers.set("x-real-client-ip", request.headers.get("CF-Connecting-IP") || "unknown");
    const init = { method: request.method, headers };
    if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;
    return fetch(UPSTREAM + target + url.search, init);
  }
};
