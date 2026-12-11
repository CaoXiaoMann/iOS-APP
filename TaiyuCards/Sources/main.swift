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
      style.textContent = `
        .tabbar {
          isolation: isolate;
          touch-action: none;
          background: linear-gradient(135deg, rgba(255,255,255,.58), rgba(255,250,240,.28) 48%, rgba(255,255,255,.42)) !important;
          -webkit-backdrop-filter: blur(24px) saturate(185%) brightness(1.06) !important;
          backdrop-filter: blur(24px) saturate(185%) brightness(1.06) !important;
          border: 1px solid rgba(255,255,255,.68) !important;
          box-shadow: 0 14px 36px rgba(73,43,8,.18), 0 2px 10px rgba(73,43,8,.10),
            inset 0 1px 0 rgba(255,255,255,.92), inset 0 -1px 0 rgba(255,255,255,.28),
            inset 1px 0 0 rgba(255,255,255,.42), inset -1px 0 0 rgba(255,255,255,.42) !important;
        }
        .tabbar::before {
          content: ""; position: absolute; z-index: 0; pointer-events: none;
          left: 12px; right: 12px; top: 2px; height: 45%; border-radius: 999px;
          background: linear-gradient(180deg, rgba(255,255,255,.52), rgba(255,255,255,0));
          filter: blur(.2px);
        }
        .app-tab-glass-indicator {
          position: absolute; z-index: 0; left: 0; top: 0; pointer-events: none;
          border-radius: 999px; opacity: 0; will-change: transform, width;
          background: linear-gradient(145deg, rgba(255,176,102,.92), rgba(249,115,22,.88) 52%, rgba(234,88,12,.92));
          border: 1px solid rgba(255,255,255,.62);
          box-shadow: 0 7px 20px rgba(234,88,12,.34), inset 0 1px 0 rgba(255,255,255,.78),
            inset 0 -8px 16px rgba(154,52,18,.18), inset 1px 0 0 rgba(255,255,255,.36);
          -webkit-backdrop-filter: blur(10px) saturate(160%);
          backdrop-filter: blur(10px) saturate(160%);
          transition: transform .48s cubic-bezier(.22,1.36,.36,1), width .36s cubic-bezier(.22,1,.36,1), opacity .18s ease;
        }
        .app-tab-glass-indicator::before {
          content: ""; position: absolute; left: 9px; right: 9px; top: 2px; height: 42%;
          border-radius: 999px; background: linear-gradient(180deg, rgba(255,255,255,.58), rgba(255,255,255,0));
        }
        .app-tab-glass-indicator.is-dragging { transition: opacity .12s ease; }
        .tabbar .tab-btn {
          z-index: 1; background: transparent !important;
          transition: color .24s ease, transform .24s cubic-bezier(.22,1,.36,1), text-shadow .24s ease;
        }
        .tabbar .tab-btn.on, .tabbar .tab-btn.app-tab-preview {
          color: #fff !important; text-shadow: 0 1px 5px rgba(124,45,18,.28);
        }
        .tabbar .tab-btn:active { transform: scale(.96); }
        .tabbar .tab-btn.on .tab-badge {
          background: rgba(255,255,255,.94) !important; color: #ea580c !important;
          border-color: rgba(255,255,255,.72) !important;
        }
        @media (prefers-color-scheme: dark) {
          .tabbar {
            background: linear-gradient(135deg, rgba(74,66,56,.58), rgba(35,32,25,.42) 52%, rgba(86,74,60,.48)) !important;
            border-color: rgba(255,255,255,.24) !important;
            box-shadow: 0 14px 36px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.34),
              inset 0 -1px 0 rgba(255,255,255,.10) !important;
          }
          .tabbar::before { background: linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,0)); }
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
        indicator.className = 'app-tab-glass-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        bar.prepend(indicator);

        let currentX = 0, currentY = 5, dragging = false, moved = false;
        let startX = 0, startIndicatorX = 0, activePointer = null, suppressClickUntil = 0;

        const render = (x, scale = 1) => {
          currentX = x;
          indicator.style.transform = `translate3d(${x}px, ${currentY}px, 0) scale(${scale})`;
        };
        const place = (btn, scale = 1) => {
          if (!btn || !btn.offsetWidth) { indicator.style.opacity = '0'; return; }
          indicator.style.width = btn.offsetWidth + 'px';
          indicator.style.height = btn.offsetHeight + 'px';
          currentY = btn.offsetTop;
          indicator.style.opacity = '1';
          render(btn.offsetLeft, scale);
        };
        const selected = () => bar.querySelector('.tab-btn.on') || buttons[0];
        const sync = () => { if (!dragging) requestAnimationFrame(() => place(selected())); };
        const nearest = centerX => buttons.reduce((best, btn) => {
          const c = btn.offsetLeft + btn.offsetWidth / 2;
          return Math.abs(c - centerX) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - centerX) ? btn : best;
        }, buttons[0]);
        const preview = btn => buttons.forEach(b => b.classList.toggle('app-tab-preview', b === btn && !b.classList.contains('on')));

        bar.addEventListener('pointerdown', e => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          activePointer = e.pointerId; dragging = true; moved = false;
          startX = e.clientX; startIndicatorX = selected().offsetLeft;
          indicator.classList.add('is-dragging');
          try { bar.setPointerCapture(e.pointerId); } catch (_) {}
        });
        bar.addEventListener('pointermove', e => {
          if (!dragging || e.pointerId !== activePointer) return;
          const dx = e.clientX - startX;
          if (Math.abs(dx) > 7) moved = true;
          if (!moved) return;
          e.preventDefault();
          const first = buttons[0], last = buttons[buttons.length - 1];
          const x = Math.max(first.offsetLeft, Math.min(last.offsetLeft, startIndicatorX + dx));
          indicator.style.width = selected().offsetWidth + 'px';
          indicator.style.height = selected().offsetHeight + 'px';
          currentY = selected().offsetTop;
          indicator.style.opacity = '1';
          render(x, 1.055);
          preview(nearest(x + indicator.offsetWidth / 2));
        });
        const finish = e => {
          if (!dragging || e.pointerId !== activePointer) return;
          dragging = false; activePointer = null;
          indicator.classList.remove('is-dragging');
          preview(null);
          if (moved) {
            suppressClickUntil = Date.now() + 450;
            const target = nearest(currentX + indicator.offsetWidth / 2);
            if (target !== selected()) target.click();
            requestAnimationFrame(() => place(selected()));
          } else {
            sync();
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

        new MutationObserver(sync).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
        new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
        window.addEventListener('resize', sync, { passive: true });
        window.addEventListener('orientationchange', () => setTimeout(sync, 80), { passive: true });
        sync(); setTimeout(sync, 120); setTimeout(sync, 500);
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
