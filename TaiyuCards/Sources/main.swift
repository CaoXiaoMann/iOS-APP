import UIKit
import WebKit

// TaiyuCards - 泰语单词卡 iOS 壳
// 本地打包 index.html + assets（无音频），音频走正式站线上取。
// 自定义 scheme taiyu://app/ 伺服包内 Resources，assets/audio/* 转发正式站。

final class LocalSchemeHandler: NSObject, WKURLSchemeHandler {
    private let remoteBase = "https://taiyu-cards.pages.dev"

    private func mime(_ path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        case "wav": return "audio/wav"
        case "mp3": return "audio/mpeg"
        default: return "application/octet-stream"
        }
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { task.didFailWithError(URLError(.badURL)); return }
        var path = url.path
        if path == "/" || path.isEmpty { path = "/index.html" }

        // 音频不打包，转发正式站
        if path.hasPrefix("/assets/audio/") {
            guard let remote = URL(string: remoteBase + path) else {
                task.didFailWithError(URLError(.badURL)); return
            }
            URLSession.shared.dataTask(with: remote) { data, response, error in
                DispatchQueue.main.async {
                    if let error = error { task.didFailWithError(error); return }
                    guard let data = data else { task.didFailWithError(URLError(.cannotLoadFromNetwork)); return }
                    let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                        headerFields: ["Content-Type": "audio/mpeg", "Content-Length": "\(data.count)"])!
                    task.didReceive(resp); task.didReceive(data); task.didFinish()
                    _ = response
                }
            }.resume()
            return
        }

        let rel = String(path.dropFirst())
        guard let fileURL = Bundle.main.url(forResource: rel, withExtension: nil),
              let data = try? Data(contentsOf: fileURL) else {
            let resp = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain"])!
            task.didReceive(resp); task.didReceive(Data("not found".utf8)); task.didFinish()
            return
        }
        let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": mime(path), "Content-Length": "\(data.count)"])!
        task.didReceive(resp); task.didReceive(data); task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class WebViewController: UIViewController, WKNavigationDelegate {
    private var webView: WKWebView!

    // App 专属底部 Tab 玻璃滑动效果：只由 iOS 壳注入，不改网站 index.html。
    // 选中胶囊弹性滑动；手指按住可拖过各 Tab，松手切换到最近一项。
    private static let tabGlassScript = #"""
    (() => {
      if (window.__taiyuAppTabGlass) return;
      window.__taiyuAppTabGlass = true;
      const style = document.createElement('style');
      // 玻璃 v2（丝滑+配色）：只保留 Tab 栏一层 backdrop-filter，选中胶囊不再叠加模糊
      // （双层模糊是 WKWebView 滑动掉帧主因）；胶囊只动 transform，不动 width/height。
      // 配色参考 Facebook 透明浅蓝玻璃：半透明浅蓝胶囊 + FB 蓝字，替代高饱和橙渐变 + 白字。
      style.textContent = `
        .tabbar {
          isolation: isolate;
          touch-action: none;
          -webkit-tap-highlight-color: transparent;
          background: linear-gradient(160deg, rgba(255,255,255,.46), rgba(232,243,255,.34) 55%, rgba(255,255,255,.42)) !important;
          -webkit-backdrop-filter: blur(20px) saturate(165%) brightness(1.04) !important;
          backdrop-filter: blur(20px) saturate(165%) brightness(1.04) !important;
          border: 1px solid rgba(255,255,255,.55) !important;
          box-shadow: 0 10px 30px rgba(24,80,160,.14), 0 2px 8px rgba(24,80,160,.08),
            inset 0 1px 0 rgba(255,255,255,.85), inset 0 -1px 0 rgba(255,255,255,.22) !important;
        }
        .tabbar::before {
          content: ""; position: absolute; z-index: 0; pointer-events: none;
          left: 14px; right: 14px; top: 2px; height: 42%; border-radius: 999px;
          background: linear-gradient(180deg, rgba(255,255,255,.38), rgba(255,255,255,0));
        }
        .app-tab-glass-indicator {
          position: absolute; z-index: 0; left: 0; top: 0; pointer-events: none;
          border-radius: 999px; opacity: 0;
          will-change: transform;
          background: linear-gradient(160deg, rgba(226,242,255,.62), rgba(199,227,255,.48) 55%, rgba(175,216,255,.44));
          border: 1px solid rgba(255,255,255,.72);
          box-shadow: 0 6px 18px rgba(24,119,242,.16), 0 1px 4px rgba(24,119,242,.10),
            inset 0 1px 0 rgba(255,255,255,.95), inset 0 -6px 12px rgba(90,160,245,.16);
          transition: transform .45s cubic-bezier(.32,.72,0,1), opacity .15s ease, box-shadow .25s ease;
        }
        .app-tab-glass-indicator::before {
          content: ""; position: absolute; left: 10px; right: 10px; top: 2px; height: 40%;
          border-radius: 999px; background: linear-gradient(180deg, rgba(255,255,255,.65), rgba(255,255,255,0));
        }
        .app-tab-glass-indicator.is-dragging {
          transition: opacity .12s ease, box-shadow .25s ease;
          box-shadow: 0 10px 26px rgba(24,119,242,.28), 0 2px 6px rgba(24,119,242,.16),
            inset 0 1px 0 rgba(255,255,255,.95), inset 0 -6px 12px rgba(90,160,245,.16);
        }
        .app-tab-glass-indicator.no-anim { transition: none !important; }
        .tabbar .tab-btn {
          z-index: 1; background: transparent !important;
          transition: color .22s ease;
        }
        .tabbar .tab-btn.on, .tabbar .tab-btn.app-tab-preview { color: #0866FF !important; }
        .tabbar .tab-btn.on .tab-badge {
          background: #1877F2 !important; color: #fff !important;
          border-color: rgba(255,255,255,.85) !important;
        }
        @media (prefers-color-scheme: dark) {
          .tabbar {
            background: linear-gradient(160deg, rgba(36,48,66,.44), rgba(24,32,44,.36) 55%, rgba(32,44,62,.42)) !important;
            -webkit-backdrop-filter: blur(18px) saturate(140%) !important;
            backdrop-filter: blur(18px) saturate(140%) !important;
            border-color: rgba(255,255,255,.18) !important;
            box-shadow: 0 10px 30px rgba(0,0,0,.36), inset 0 1px 0 rgba(255,255,255,.26),
              inset 0 -1px 0 rgba(255,255,255,.06) !important;
          }
          .tabbar::before { background: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0)); }
          .app-tab-glass-indicator {
            background: linear-gradient(160deg, rgba(140,197,255,.26), rgba(90,160,245,.20) 55%, rgba(45,125,230,.18));
            border-color: rgba(160,210,255,.40);
            box-shadow: 0 6px 18px rgba(0,0,0,.30), inset 0 1px 0 rgba(255,255,255,.32);
          }
          .app-tab-glass-indicator::before { background: linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,0)); }
          .tabbar .tab-btn.on, .tabbar .tab-btn.app-tab-preview { color: #8EC5FF !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .app-tab-glass-indicator, .tabbar .tab-btn { transition: none !important; }
        }
      `;
      document.head.appendChild(style);

      const setup = () => {
        const bar = document.getElementById('tabbar');
        if (!bar) return false;
        if (bar.querySelector('.app-tab-glass-indicator')) return true;
        const buttons = Array.from(bar.querySelectorAll('.tab-btn'));
        if (!buttons.length) return false;
        const indicator = document.createElement('div');
        indicator.className = 'app-tab-glass-indicator no-anim';
        indicator.setAttribute('aria-hidden', 'true');
        bar.prepend(indicator);

        // 几何只在布局变化/按下时量一次并缓存，拖动全程只写 transform（零布局读取）
        let geom = [], barW = 0, curX = 0, curY = 5, lastSel = null, lastPreview = null;
        let dragging = false, moved = false, activePointer = null, suppressClickUntil = 0;
        let startX = 0, startIndX = 0, pendingX = null, rafId = 0;
        let velX = 0, lastMoveX = 0, lastMoveT = 0;

        const render = x => {
          curX = x;
          indicator.style.transform = `translate3d(${x}px, ${curY}px, 0)`;
        };
        const measure = () => {
          geom = buttons.map(b => ({ btn: b, x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }));
          barW = bar.offsetWidth;
          const g = geom[0];
          if (g && g.w) { indicator.style.width = g.w + 'px'; indicator.style.height = g.h + 'px'; curY = g.y; }
        };
        const selectedIdx = () => Math.max(0, buttons.findIndex(b => b.classList.contains('on')));
        const place = animate => {
          if (!bar.offsetWidth) { indicator.style.opacity = '0'; return; }
          if (!geom.length || bar.offsetWidth !== barW) measure();
          const g = geom[selectedIdx()];
          if (!g || !g.w) { indicator.style.opacity = '0'; return; }
          curY = g.y;
          indicator.style.opacity = '1';
          if (!animate) indicator.classList.add('no-anim');
          render(g.x);
          if (!animate) requestAnimationFrame(() => indicator.classList.remove('no-anim'));
          lastSel = buttons[selectedIdx()];
        };
        const sync = () => {
          if (dragging) return;
          const sel = buttons[selectedIdx()];
          if (sel === lastSel && bar.offsetWidth === barW && indicator.style.opacity === '1') return;
          requestAnimationFrame(() => place(true));
        };
        const nearestIdx = centerX => {
          let best = 0, bestD = Infinity;
          geom.forEach((g, i) => { const d = Math.abs(g.x + g.w / 2 - centerX); if (d < bestD) { bestD = d; best = i; } });
          return best;
        };
        const preview = idx => {
          if (idx === lastPreview) return;
          lastPreview = idx;
          buttons.forEach((b, i) => b.classList.toggle('app-tab-preview', i === idx && !b.classList.contains('on')));
        };
        // 抓住正在滑动的胶囊时，从它当前实际位置接管，不跳回起点
        const currentTransformX = () => {
          const m = new DOMMatrixReadOnly(getComputedStyle(indicator).transform);
          return Number.isFinite(m.e) ? m.e : curX;
        };

        bar.addEventListener('pointerdown', e => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          measure();
          activePointer = e.pointerId; dragging = true; moved = false;
          startX = e.clientX; lastMoveX = e.clientX; lastMoveT = e.timeStamp; velX = 0;
          startIndX = currentTransformX();
          indicator.classList.add('is-dragging');
          render(startIndX);
          try { bar.setPointerCapture(e.pointerId); } catch (_) {}
        });
        bar.addEventListener('pointermove', e => {
          if (!dragging || e.pointerId !== activePointer) return;
          const dx = e.clientX - startX;
          if (!moved && Math.abs(dx) <= 6) return;
          moved = true;
          e.preventDefault();
          const dt = Math.max(1, e.timeStamp - lastMoveT);
          velX = velX * 0.7 + ((e.clientX - lastMoveX) / dt) * 0.3;
          lastMoveX = e.clientX; lastMoveT = e.timeStamp;
          const min = geom[0].x, max = geom[geom.length - 1].x;
          let x = startIndX + dx;
          if (x < min) x = min + (x - min) * 0.35;       // 两端橡皮筋
          else if (x > max) x = max + (x - max) * 0.35;
          pendingX = x;
          if (!rafId) rafId = requestAnimationFrame(() => {
            rafId = 0;
            if (pendingX === null) return;
            render(pendingX);
            preview(nearestIdx(pendingX + geom[0].w / 2));
            pendingX = null;
          });
        });
        const finish = e => {
          if (!dragging || e.pointerId !== activePointer) return;
          dragging = false; activePointer = null;
          if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
          if (pendingX !== null) { render(pendingX); pendingX = null; }
          indicator.classList.remove('is-dragging');
          preview(null);
          if (moved) {
            suppressClickUntil = Date.now() + 450;
            let idx = nearestIdx(curX + geom[0].w / 2);
            if (Math.abs(velX) > 0.45)  // 快速甩动按方向进一格
              idx = Math.max(0, Math.min(buttons.length - 1, idx + (velX > 0 ? 1 : -1)));
            void indicator.offsetWidth;  // 让 transition 先恢复，再滑向目标
            if (buttons[idx] !== buttons[selectedIdx()]) buttons[idx].click();
            place(true);
          } else {
            place(true);
          }
          moved = false;
        };
        bar.addEventListener('pointerup', finish);
        bar.addEventListener('pointercancel', finish);
        bar.addEventListener('click', e => {
          if (Date.now() < suppressClickUntil && e.isTrusted) {
            e.preventDefault(); e.stopPropagation();
          }
        }, true);

        // 只在选中项真的变化时同步（预览 class 变化不触发，避免观察器自激）
        new MutationObserver(sync).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
        new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
        window.addEventListener('orientationchange', () => setTimeout(() => { measure(); place(false); }, 80), { passive: true });
        measure(); place(false);
        setTimeout(() => { measure(); place(false); }, 150);
        return true;
      };
      if (!setup()) {
        const timer = setInterval(() => { if (setup()) clearInterval(timer); }, 100);
        setTimeout(() => clearInterval(timer), 10000);
      }
    })();
    """#

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(LocalSchemeHandler(), forURLScheme: "taiyu")
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
        cfg.userContentController.addUserScript(WKUserScript(
            source: Self.tabGlassScript,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = true
        // 顶部避开状态栏/灵动岛：WebView 顶边钉安全区，底部仍贴屏底
        let container = UIView()
        container.backgroundColor = UIColor(red: 0.984, green: 0.973, blue: 0.945, alpha: 1)
        webView.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: container.safeAreaLayoutGuide.topAnchor),
            webView.leadingAnchor.constraint(equalTo: container.safeAreaLayoutGuide.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: container.safeAreaLayoutGuide.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: container.bottomAnchor),
        ])
        view = container
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.load(URLRequest(url: URL(string: "taiyu://app/index.html")!))
    }

    // 外链（查词翻译/反馈/TTS）放行 https，其余 scheme 拦截
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let scheme = navigationAction.request.url?.scheme,
           scheme != "taiyu" && scheme != "https" && scheme != "http" && scheme != "about" && scheme != "data" && scheme != "blob" {
            decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }
}

final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let win = UIWindow(frame: UIScreen.main.bounds)
        win.rootViewController = WebViewController()
        win.backgroundColor = UIColor(red: 0.984, green: 0.973, blue: 0.945, alpha: 1)
        win.makeKeyAndVisible()
        window = win
        return true
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv,
                  nil, NSStringFromClass(AppDelegate.self))
