import UIKit
import WebKit

// TaiyuCards - 泰语单词卡 iOS 壳
// 本地打包 index.html + assets（无音频），音频走正式站线上取。
// 自定义 scheme taiyu://app/ 伺服包内 Resources，assets/audio/* 转发正式站。

final class LocalSchemeHandler: NSObject, WKURLSchemeHandler {
    private let remoteBase = "https://taiyu-cards.pages.dev"
    // 在途音频转发任务表（2026-12-11 闪退修复）：快速连跳时 WebKit 会 stop
    // 上一条任务；若网络回来后再回调已停止任务，WebKit 抛
    // NSInternalInconsistencyException（already been stopped）致闪退。
    // start 登记、stop 注销并 cancel，异步回来先查表、还在才回调。
    // start/stop 与 completion（已 dispatch 到 main）都在主线程，表无需加锁。
    private var pending: [ObjectIdentifier: URLSessionDataTask] = [:]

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
            let id = ObjectIdentifier(task as AnyObject)
            let dataTask = URLSession.shared.dataTask(with: remote) { [weak self] data, response, error in
                DispatchQueue.main.async {
                    // 已被 stop 注销的任务绝不再回调（否则 WebKit 抛异常闪退）；
                    // 回调前先注销，防重复 finish。
                    guard let self, self.pending.removeValue(forKey: id) != nil else { return }
                    if let error = error { task.didFailWithError(error); return }
                    guard let data = data else { task.didFailWithError(URLError(.cannotLoadFromNetwork)); return }
                    let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                        headerFields: ["Content-Type": "audio/mpeg", "Content-Length": "\(data.count)"])!
                    task.didReceive(resp); task.didReceive(data); task.didFinish()
                    _ = response
                }
            }
            pending[id] = dataTask
            dataTask.resume()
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

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task as AnyObject)
        pending.removeValue(forKey: id)?.cancel()
    }
}

// 原生系统级玻璃 Tab（2026-12-11 用户定：不要手绘，要苹果商店那种原生的）：
// 用标准 UITabBarController，不设任何自定义 appearance——iOS 26 上系统自动
// 给 Liquid Glass 悬浮胶囊 Tab（折射/高光/选中滑动全是系统材质与动画，
// 120Hz 由系统渲染），旧系统则是系统毛玻璃 Tab。网页自带 .tabbar 由注入
// 脚本隐藏，双向同步：点原生 Tab -> 点网页对应按钮换视图；网页内部换视图
// -> 回报原生选中项/显隐/单词本角标。单个 WKWebView 在五个宿主间搬家，
// 学习状态不丢。网站源码与正式站零改动。
final class TabHostViewController: UIViewController {
    override func loadView() {
        let v = UIView()
        v.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? .black : UIColor(red: 0.980, green: 0.973, blue: 0.957, alpha: 1) }
        view = v
    }
}

final class RootTabBarController: UITabBarController, UITabBarControllerDelegate,
                                  WKNavigationDelegate, WKScriptMessageHandler {
    private var webView: WKWebView!
    private var hosts: [TabHostViewController] = []
    private let tabKeys = ["learn", "search", "typing", "book", "settings"]

    // 注入脚本：隐藏网页 Tab 栏，把网页当前 Tab/显隐/角标回报原生。
    // 显隐口径与网站 CSS 一致（这些 view-* 显示 Tab，背词卡/完成/反馈隐藏）。
    private static let bridgeScript = #"""
    (() => {
      if (window.__taiyuNativeTab) return;
      window.__taiyuNativeTab = true;
      const style = document.createElement('style');
      style.textContent = '.tabbar { display: none !important; }';
      document.head.appendChild(style);
      const VISIBLE = ['view-start','view-search','view-book','view-detail',
        'view-reviewlist','view-wordstart','view-sentstart','view-typing',
        'view-scenes','view-scene','view-dialogue','view-tones',
        'view-settings','view-typingsettings'];
      let last = '';
      const report = () => {
        const bar = document.getElementById('tabbar');
        if (!bar || !window.webkit || !window.webkit.messageHandlers.taiyuTab) return;
        const on = bar.querySelector('.tab-btn.on');
        const badgeEl = document.getElementById('tabBookBadge');
        const badge = (badgeEl && !badgeEl.hidden) ? (parseInt(badgeEl.textContent, 10) || 0) : 0;
        const msg = {
          tab: on ? on.getAttribute('data-tab') : null,
          visible: VISIBLE.some(c => document.body.classList.contains(c)),
          badge: badge,
          theme: localStorage.getItem('thai-cards-theme-v1') || 'system'
        };
        const key = JSON.stringify(msg);
        if (key === last) return;
        last = key;
        window.webkit.messageHandlers.taiyuTab.postMessage(msg);
      };
      const start = () => {
        const bar = document.getElementById('tabbar');
        if (!bar) return false;
        new MutationObserver(report).observe(document.body,
          { attributes: true, attributeFilter: ['class'] });
        new MutationObserver(report).observe(bar,
          { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'],
            childList: true, characterData: true });
        new MutationObserver(report).observe(document.documentElement,
          { attributes: true, attributeFilter: ['data-theme'] });
        if (window.matchMedia) {
          window.matchMedia('(prefers-color-scheme: dark)')
            .addEventListener('change', report);
        }
        report();
        return true;
      };
      if (!start()) {
        const timer = setInterval(() => { if (start()) clearInterval(timer); }, 100);
        setTimeout(() => clearInterval(timer), 10000);
      }
    })();
    """#

    // 网站款练字图标：SVG 路径
    // M4.5 19.5l1-3.8L16.8 4.4a2 2 0 0 1 2.8 2.8L8.3 18.5l-3.8 1z
    // M14.8 6.4l2.8 2.8 / M11.5 20.5H18，24 网格缩放到 25pt。
    private static func typingTabIcon() -> UIImage {
        let size = CGSize(width: 25, height: 25)
        let s = size.width / 24
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: x * s, y: y * s)
        }
        let img = UIGraphicsImageRenderer(size: size).image { _ in
            UIColor.black.setStroke()
            let path = UIBezierPath()
            path.lineWidth = 1.8 * s
            path.lineCapStyle = .round
            path.lineJoinStyle = .round
            path.move(to: p(4.5, 19.5))
            path.addLine(to: p(5.5, 15.7))
            path.addLine(to: p(16.8, 4.4))
            path.addQuadCurve(to: p(19.6, 7.2), controlPoint: p(19.9, 4.1))
            path.addLine(to: p(8.3, 18.5))
            path.close()
            path.move(to: p(14.8, 6.4))
            path.addLine(to: p(17.6, 9.2))
            path.move(to: p(11.5, 20.5))
            path.addLine(to: p(18, 20.5))
            path.stroke()
        }
        return img.withRenderingMode(.alwaysTemplate)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        delegate = self

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(LocalSchemeHandler(), forURLScheme: "taiyu")
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
        cfg.userContentController.add(self, name: "taiyuTab")
        cfg.userContentController.addUserScript(WKUserScript(
            source: Self.bridgeScript,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // 禁双击/捏合放大（2026-12-11 用户定，App 同网站）：锁缩放比并关捏合手势
        webView.scrollView.minimumZoomScale = 1
        webView.scrollView.maximumZoomScale = 1
        webView.scrollView.bouncesZoom = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.allowsBackForwardNavigationGestures = false
        webView.translatesAutoresizingMaskIntoConstraints = false

        // 系统 Tab：标题 + 图标，不碰 appearance/tint，材质全交系统。
        // 练字图标按用户定与网站款一致：不用 SF pencil.line，按网站
        // .tab-btn[data-tab=typing] 的 SVG 路径（24 网格、线宽 1.8、
        // 圆头圆角）原样描一支斜铅笔 + 右下短横线，模板图随系统染色。
        let defs: [(String, String)] = [
            ("学习", "book"),
            ("查词", "magnifyingglass"),
            ("练字", ""),
            ("单词本", "bookmark"),
            ("设置", "gearshape"),
        ]
        hosts = defs.enumerated().map { i, d in
            let host = TabHostViewController()
            host.tabBarItem = UITabBarItem(
                title: d.0,
                image: i == 2 ? Self.typingTabIcon() : UIImage(systemName: d.1),
                tag: i)
            return host
        }
        viewControllers = hosts
        selectedIndex = 0
        attachWebView(to: hosts[0])
        webView.load(URLRequest(url: URL(string: "taiyu://app/index.html")!))
    }

    // 单个 WebView 搬到当前宿主：顶边钉安全区（避状态栏/灵动岛），
    // 底边贴屏底，内容从原生玻璃 Tab 底下透出来（网页已预留底部让位）
    private func attachWebView(to host: TabHostViewController) {
        if webView.superview === host.view { return }
        webView.removeFromSuperview()
        host.view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: host.view.safeAreaLayoutGuide.topAnchor),
            webView.leadingAnchor.constraint(equalTo: host.view.safeAreaLayoutGuide.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: host.view.safeAreaLayoutGuide.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: host.view.bottomAnchor),
        ])
    }

    // 点原生 Tab（含重复点当前项，与网页 Tab 行为一致）-> 点网页按钮换视图
    func tabBarController(_ tabBarController: UITabBarController,
                          didSelect viewController: UIViewController) {
        guard let idx = hosts.firstIndex(where: { $0 === viewController }) else { return }
        attachWebView(to: hosts[idx])
        let key = tabKeys[idx]
        webView.evaluateJavaScript(
            "document.querySelector('.tab-btn[data-tab=\"\(key)\"]')?.click()",
            completionHandler: nil)
    }

    // 网页内部换视图 -> 同步原生选中项、显隐与单词本角标
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "taiyuTab",
              let body = message.body as? [String: Any] else { return }
        if let visible = body["visible"] as? Bool {
            tabBar.isHidden = !visible
        }
        if let badge = body["badge"] as? Int, hosts.count > 3 {
            hosts[3].tabBarItem.badgeValue = badge > 0 ? "\(badge)" : nil
        }
        if let tab = body["tab"] as? String,
           let idx = tabKeys.firstIndex(of: tab), idx != selectedIndex {
            selectedIndex = idx
            attachWebView(to: hosts[idx])
        }
        // 新 zip §九：手动外观同步原生外层——根窗口 overrideUserInterfaceStyle
        // 决定状态栏字色与原生 TabBar 玻璃深浅；跟随系统回 unspecified。
        // 窗口/WebView/宿主底色同页面顶色（深 #000 / 浅 #FAF8F4）无缝衔接。
        if let theme = body["theme"] as? String {
            let style: UIUserInterfaceStyle =
                theme == "dark" ? .dark : (theme == "light" ? .light : .unspecified)
            overrideUserInterfaceStyle = style
            view.window?.overrideUserInterfaceStyle = style
            let dark = style == .dark ||
                (style == .unspecified && UIScreen.main.traitCollection.userInterfaceStyle == .dark)
            let bg = dark ? UIColor.black
                : UIColor(red: 0.980, green: 0.973, blue: 0.957, alpha: 1)
            view.window?.backgroundColor = bg
            view.backgroundColor = bg
            webView.backgroundColor = bg
            webView.scrollView.backgroundColor = bg
            hosts.forEach { $0.view.backgroundColor = bg }
            setNeedsStatusBarAppearanceUpdate()
        }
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
        win.rootViewController = RootTabBarController()
        win.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? .black : UIColor(red: 0.980, green: 0.973, blue: 0.957, alpha: 1) }
        win.makeKeyAndVisible()
        window = win
        return true
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv,
                  nil, NSStringFromClass(AppDelegate.self))
