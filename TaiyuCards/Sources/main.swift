import AVFoundation
import MediaPlayer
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
    private let audioSession: URLSession = {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 15
        cfg.timeoutIntervalForResource = 30
        return URLSession(configuration: cfg)
    }()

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
            let query = url.query.map { "?\($0)" } ?? ""
            guard let remote = URL(string: remoteBase + path + query) else {
                task.didFailWithError(URLError(.badURL)); return
            }
            let id = ObjectIdentifier(task as AnyObject)
            let dataTask = audioSession.dataTask(with: remote) { [weak self] data, response, error in
                DispatchQueue.main.async {
                    // 已被 stop 注销的任务绝不再回调（否则 WebKit 抛异常闪退）；
                    // 回调前先注销，防重复 finish。
                    guard let self, self.pending.removeValue(forKey: id) != nil else { return }
                    if let error = error { task.didFailWithError(error); return }
                    if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                        task.didFailWithError(URLError(.resourceUnavailable)); return
                    }
                    guard let data = data, !data.isEmpty else {
                        task.didFailWithError(URLError(.cannotLoadFromNetwork)); return
                    }
                    let ct = (response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Type") ?? "audio/mpeg"
                    let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                        headerFields: ["Content-Type": ct, "Content-Length": "\(data.count)", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS"])!
                    task.didReceive(resp); task.didReceive(data); task.didFinish()
                }
            }
            pending[id] = dataTask
            dataTask.resume()
            return
        }

        let rel = String(path.dropFirst())
        // §224 内容联网更新：已下载当前版优先、包内兜底；音频转发分支在上不变。
        guard let fileURL = TaiyuContentProvider().fileURL(forRelativePath: rel),
              let data = try? Data(contentsOf: fileURL) else {
            let resp = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain"])!
            task.didReceive(resp); task.didReceive(Data("not found".utf8)); task.didFinish()
            return
        }
        let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": mime(path), "Content-Length": "\(data.count)", "Access-Control-Allow-Origin": "*"])!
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
                                  WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler,
                                  AVAudioPlayerDelegate {
    private var nativePlayer: AVAudioPlayer?
    private var nativeAudioId: Int = 0
    private var nativeAudioTask: URLSessionDataTask?
    private let nativeAudioCache: NSCache<NSString, NSData> = {
        let c = NSCache<NSString, NSData>()
        c.countLimit = 60
        c.totalCostLimit = 8 * 1024 * 1024
        return c
    }()
    private lazy var nativeAudioSession: URLSession = {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 15
        cfg.timeoutIntervalForResource = 30
        return URLSession(configuration: cfg)
    }()

    private func ensurePlaybackNoIslandSession() {
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? s.setActive(true)
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    private func sendNativeAudioEvent(_ id: Int, _ type: String) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__taiyuNativeAudioEvent && window.__taiyuNativeAudioEvent({id:\(id),type:\"\(type)\"})",
                completionHandler: nil)
        }
    }

    private func stopNativeAudio() {
        nativeAudioTask?.cancel()
        nativeAudioTask = nil
        nativePlayer?.delegate = nil
        nativePlayer?.stop()
        nativePlayer = nil
    }

    private func startNativeAudio(id: Int, data: Data, rate: Float) {
        ensurePlaybackNoIslandSession()
        do {
            let p = try AVAudioPlayer(data: data)
            p.delegate = self
            p.enableRate = true
            p.rate = max(0.5, min(rate, 2.0))
            p.prepareToPlay()
            nativePlayer = p
            if p.play() {
                sendNativeAudioEvent(id, "start")
            } else {
                nativePlayer = nil
                sendNativeAudioEvent(id, "fail")
            }
        } catch {
            nativePlayer = nil
            sendNativeAudioEvent(id, "fail")
        }
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        if nativePlayer === player {
            let id = nativeAudioId
            nativePlayer = nil
            sendNativeAudioEvent(id, flag ? "end" : "fail")
        }
    }

    func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        if nativePlayer === player {
            let id = nativeAudioId
            nativePlayer = nil
            sendNativeAudioEvent(id, "fail")
        }
    }
    private var webView: WKWebView!
    private var hosts: [TabHostViewController] = []
    private let tabKeys = ["learn", "search", "typing", "book", "settings"]
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let selectionFeedback = UISelectionFeedbackGenerator()

    // 注入脚本：隐藏网页 Tab 栏与“添加到主屏幕”入口，消除网页长按选字/菜单质感，
    // 接入原生触感反馈与 iOS 分享面板导出，并把当前 Tab/显隐/角标回报原生。
    private static let bridgeScript = #"""
    (() => {
      if (window.__taiyuNativeTab) return;
      window.__taiyuNativeTab = true;
      const style = document.createElement('style');
      style.textContent = `
        .tabbar, #addHomeBtn { display: none !important; }
        * { -webkit-touch-callout: none !important; -webkit-tap-highlight-color: transparent !important; }
        body, button, a, label, .card, .home-tile, .sub-tile, .set-tile,
        .tp-key, .chip, .topbar, .navbar, .drawer, .book-sheet, .clear-card {
          -webkit-user-select: none !important; user-select: none !important;
        }
        input, textarea, [contenteditable="true"] {
          -webkit-user-select: text !important; user-select: text !important;
          -webkit-touch-callout: default !important;
        }
      `;
      document.head.appendChild(style);
      document.addEventListener('contextmenu', e => {
        const tag = e.target && e.target.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
      }, { passive: false });
      document.addEventListener('pointerdown', e => {
        if (!window.webkit || !window.webkit.messageHandlers.taiyuHaptic) return;
        const el = e.target && e.target.closest && e.target.closest(
          '.tp-key, .btn-known, .btn-book, .btn-next, .btn-prev, .btn-speak, .home-tile, .sub-tile, .set-tile, .chip, .tp-pill, .btn-start-primary'
        );
        if (!el) return;
        const kind = el.classList.contains('tp-key') || el.classList.contains('chip') ? 'selection' : 'light';
        window.webkit.messageHandlers.taiyuHaptic.postMessage(kind);
      }, { passive: true });
      document.addEventListener('click', e => {
        const a = e.target && e.target.closest && e.target.closest('a[download]');
        if (!a || !a.href || !a.href.startsWith('blob:')) return;
        if (!window.webkit || !window.webkit.messageHandlers.taiyuShare) return;
        e.preventDefault();
        fetch(a.href).then(r => r.text()).then(content => {
          window.webkit.messageHandlers.taiyuShare.postMessage({
            filename: a.getAttribute('download') || 'taiyu-backup.json',
            content: content
          });
        }).catch(() => {});
      }, true);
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
        lightImpact.prepare()
        selectionFeedback.prepare()

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(LocalSchemeHandler(), forURLScheme: "taiyu")
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
        cfg.userContentController.add(self, name: "taiyuTab")
        cfg.userContentController.add(self, name: "taiyuHaptic")
        cfg.userContentController.add(self, name: "taiyuShare")
        cfg.userContentController.add(self, name: "taiyuUpdate")
        cfg.userContentController.add(self, name: "taiyuAudioDiag")
        cfg.userContentController.add(self, name: "taiyuAudio")
        cfg.userContentController.addUserScript(WKUserScript(
            source: Self.bridgeScript,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.allowsLinkPreview = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.showsHorizontalScrollIndicator = false
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.scrollView.alwaysBounceHorizontal = false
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
        ContentUpdateManager.shared.onRollback = { [weak self] in
            self?.webView.load(URLRequest(url: URL(string: "taiyu://app/index.html")!))
        }
        ContentUpdateManager.shared.armSelfTestWatchdog()
        webView.load(URLRequest(url: URL(string: "taiyu://app/index.html")!))
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            ContentUpdateManager.shared.checkForUpdateInBackground()
        }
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
        selectionFeedback.selectionChanged()
        attachWebView(to: hosts[idx])
        let key = tabKeys[idx]
        webView.evaluateJavaScript(
            "document.querySelector('.tab-btn[data-tab=\"\(key)\"]')?.click()",
            completionHandler: nil)
    }

    // 网页内部换视图 -> 同步原生选中项、显隐与单词本角标
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        if message.name == "taiyuHaptic", let kind = message.body as? String {
            if kind == "selection" {
                selectionFeedback.selectionChanged()
            } else {
                lightImpact.impactOccurred()
            }
            return
        }
        if message.name == "taiyuShare", let dict = message.body as? [String: Any],
           let filename = dict["filename"] as? String,
           let content = dict["content"] as? String {
            let safeName = (filename as NSString).lastPathComponent
            let tmpURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
            do {
                try content.write(to: tmpURL, atomically: true, encoding: .utf8)
                let av = UIActivityViewController(activityItems: [tmpURL], applicationActivities: nil)
                av.completionWithItemsHandler = { _, _, _, _ in
                    try? FileManager.default.removeItem(at: tmpURL)
                }
                if let pop = av.popoverPresentationController {
                    pop.sourceView = view
                    pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
                }
                present(av, animated: true)
            } catch {}
            return
        }
        if message.name == "taiyuAudio" {
            guard let body = message.body as? [String: Any],
                  let action = body["action"] as? String else { return }
            if action == "stop" {
                nativeAudioId += 1
                stopNativeAudio()
                return
            }
            if action == "play", let id = body["id"] as? Int, let rawUrl = body["url"] as? String {
                let rate = Float((body["rate"] as? NSNumber)?.doubleValue ?? 1.0)
                nativeAudioId = id
                stopNativeAudio()
                let resolved = rawUrl.hasPrefix("assets/") ? ("https://taiyu-cards.pages.dev/" + rawUrl) : rawUrl
                if let cached = nativeAudioCache.object(forKey: resolved as NSString) {
                    startNativeAudio(id: id, data: cached as Data, rate: rate)
                    return
                }
                guard let url = URL(string: resolved) else {
                    sendNativeAudioEvent(id, "fail"); return
                }
                let task = nativeAudioSession.dataTask(with: url) { [weak self] data, resp, err in
                    DispatchQueue.main.async {
                        guard let self, self.nativeAudioId == id else { return }
                        self.nativeAudioTask = nil
                        if err != nil { self.sendNativeAudioEvent(id, "fail"); return }
                        if let http = resp as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                            self.sendNativeAudioEvent(id, "fail"); return
                        }
                        guard let data, !data.isEmpty else {
                            self.sendNativeAudioEvent(id, "fail"); return
                        }
                        self.nativeAudioCache.setObject(data as NSData, forKey: resolved as NSString, cost: data.count)
                        self.startNativeAudio(id: id, data: data, rate: rate)
                    }
                }
                nativeAudioTask = task
                task.resume()
            }
            return
        }
        if message.name == "taiyuAudioDiag" {
            let body = message.body as? [String: Any]
            let event = body?["event"] as? String ?? "ping"
            let s = AVAudioSession.sharedInstance()
            let opts = s.categoryOptions
            var optNames: [String] = []
            if opts.contains(.mixWithOthers) { optNames.append("mixWithOthers") }
            if opts.contains(.duckOthers) { optNames.append("duckOthers") }
            if opts.contains(.allowBluetooth) { optNames.append("allowBluetooth") }
            if opts.contains(.allowBluetoothA2DP) { optNames.append("allowBluetoothA2DP") }
            if opts.contains(.defaultToSpeaker) { optNames.append("defaultToSpeaker") }
            let np = MPNowPlayingInfoCenter.default().nowPlayingInfo
            let rc = MPRemoteCommandCenter.shared()
            var rcOn: [String] = []
            if rc.playCommand.isEnabled { rcOn.append("play") }
            if rc.pauseCommand.isEnabled { rcOn.append("pause") }
            if rc.togglePlayPauseCommand.isEnabled { rcOn.append("toggle") }
            if rc.nextTrackCommand.isEnabled { rcOn.append("next") }
            if rc.previousTrackCommand.isEnabled { rcOn.append("prev") }
            let payload: [String: Any] = [
                "event": event,
                "category": s.category.rawValue,
                "mode": s.mode.rawValue,
                "optionsRaw": opts.rawValue,
                "options": optNames,
                "isOtherAudioPlaying": s.isOtherAudioPlaying,
                "secondaryShouldBeSilenced": s.secondaryAudioShouldBeSilencedHint,
                "nowPlayingIsNil": np == nil,
                "nowPlayingKeys": np.map { Array($0.keys) } ?? [],
                "remoteEnabled": rcOn,
                "bundleVer": ContentUpdateManager.bundleContentVersion,
                "currentVer": ContentUpdateManager.shared.currentVersion
            ]
            if let data = try? JSONSerialization.data(withJSONObject: payload),
               let json = String(data: data, encoding: .utf8) {
                self.webView.evaluateJavaScript(
                    "window.__taiyuNativeAudioDiag && window.__taiyuNativeAudioDiag(\(json))",
                    completionHandler: nil)
            }
            return
        }
        if message.name == "taiyuUpdate", let dict = message.body as? [String: Any],
           let action = dict["action"] as? String {
            let mgr = ContentUpdateManager.shared
            func send(_ stateName: String, _ progress: Double = 0) {
                let payload = mgr.statusDictionary(stateName: stateName, progress: progress)
                if let data = try? JSONSerialization.data(withJSONObject: payload),
                   let json = String(data: data, encoding: .utf8) {
                    self.webView.evaluateJavaScript(
                        "window.__taiyuUpdateStatus && window.__taiyuUpdateStatus(\(json))",
                        completionHandler: nil)
                }
            }
            switch action {
            case "status":
                send(mgr.pendingVersion != nil ? "readyToApply" : "idle")
            case "check":
                mgr.checkForUpdateManually { status in
                    switch status {
                    case .upToDate: send("upToDate")
                    case .downloading(let p): send("downloading", p)
                    case .readyToApply: send("readyToApply")
                    case .shellTooOld: send("shellTooOld")
                    case .deferredCellular: send("deferredCellular")
                    case .failed: send("failed")
                    }
                }
            case "selftest":
                mgr.reportSelfTest(
                    dataVersion: dict["dataVersion"] as? String ?? "",
                    wordPoolCount: dict["wordPoolCount"] as? Int ?? 0,
                    engineReady: dict["engineReady"] as? Bool ?? false,
                    fatalError: dict["fatalError"] as? Bool ?? true)
            default:
                break
            }
            return
        }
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

    // 后台内存回收导致 WebContent 进程被杀时自动重载，避免回前台白屏
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // 处理 target="_blank" / window.open 外链，交系统 Safari 打开
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if navigationAction.targetFrame == nil, let url = navigationAction.request.url,
           let scheme = url.scheme?.lowercased(), scheme == "https" {
            UIApplication.shared.open(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let ac = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        ac.addAction(UIAlertAction(title: "好", style: .default) { _ in completionHandler() })
        present(ac, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let ac = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        ac.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        ac.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(ac, animated: true)
    }

    // 仅放行 taiyu / https / about / data / blob，拦截非预期 scheme（含明文 http）
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let scheme = navigationAction.request.url?.scheme?.lowercased(),
           scheme != "taiyu" && scheme != "https" && scheme != "about" && scheme != "data" && scheme != "blob" {
            decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }
}

final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? session.setActive(true)
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        let rc = MPRemoteCommandCenter.shared()
        rc.playCommand.isEnabled = false
        rc.pauseCommand.isEnabled = false
        rc.togglePlayPauseCommand.isEnabled = false
        rc.nextTrackCommand.isEnabled = false
        rc.previousTrackCommand.isEnabled = false
    }

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // 确保拨动静音键时单词/例句发音仍可正常播放；必须带 .mixWithOthers + setActive(true)
        // 锁定原生音频会话，既绕过静音开关又不会抢占灵动岛/锁屏媒体控制
        configureAudioSession()
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.configureAudioSession()
        }
        nc.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  AVAudioSession.InterruptionType(rawValue: raw) == .ended else { return }
            self?.configureAudioSession()
        }
        nc.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.configureAudioSession()
        }
        ContentUpdateManager.shared.applyPendingVersionAtLaunch()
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

// MARK: - §224 App 内容联网更新（开发方模块审核修复后合入）
// 壳与内容两层：内容（index/engine/data 等）联网更新，包内版永远兜底；
// 不改 taiyu://app origin（学习记录不丢），不改音频转发，只从正式站
// https 拉包并逐文件 SHA-256 校验，整版通过才切换、下次启动生效，
// 失败回退上一版。修复交付骨架问题：staging 未移入 versions（pending
// 永不生效）、无蜂窝策略、无大小上限、contentVersion 未校验、包内文件
// 不参与增量复用、进度回调重复触发完成回调、自检无 watchdog。
import CryptoKit
import Network

final class ContentUpdateManager {
    static let shared = ContentUpdateManager()
    static let bundleContentVersion = "20261213-22"

    enum UpdateStatus {
        case upToDate
        case downloading(progress: Double)
        case readyToApply(version: String)
        case shellTooOld(requiredShell: String)
        case deferredCellular
        case failed(reason: String)
    }

    struct Manifest: Decodable {
        let contentVersion: String
        let dataVersion: String
        let minShellVersion: String
        let publishedAt: String
        let files: [ManifestFile]
    }
    struct ManifestFile: Decodable {
        let path: String
        let size: Int64
        let sha256: String
    }

    private let base = URL(string: "https://taiyu-cards.pages.dev/app-content/")!
    private let manifestURL = URL(string: "https://taiyu-cards.pages.dev/app-content/manifest.json")!
    private var shellVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
    }
    private let fm = FileManager.default
    private let queue = DispatchQueue(label: "taiyu.content.update", qos: .utility)
    private var taskRunning = false
    private var statusHandler: ((UpdateStatus) -> Void)?
    var onRollback: (() -> Void)?

    private var root: URL {
        fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("TaiyuContent", isDirectory: true)
    }
    private var versionsDir: URL { root.appendingPathComponent("versions", isDirectory: true) }
    private var stagingDir: URL { root.appendingPathComponent("staging", isDirectory: true) }
    private var stateURL: URL { root.appendingPathComponent("state.json") }
    private var failuresURL: URL { root.appendingPathComponent("failed-versions.json") }

    private struct State: Codable {
        var currentVersion: String?
        var previousVersion: String?
        var pendingVersion: String?
        var lastCheck: Date?
        var candidateToVerify: String?
    }
    private let stateLock = NSRecursiveLock()
    private var _state = State()
    private var state: State {
        get { stateLock.lock(); defer { stateLock.unlock() }; return _state }
        set { stateLock.lock(); defer { stateLock.unlock() }; _state = newValue }
    }

    private init() {
        try? fm.createDirectory(at: versionsDir, withIntermediateDirectories: true)
        try? fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: stateURL),
           let saved = try? JSONDecoder().decode(State.self, from: data) { state = saved }
        // 新壳包内版比已下载版新时以包内版为准，避免旧下载版盖住新包。
        if let cur = state.currentVersion,
           compareContentVersions(Self.bundleContentVersion, cur) > 0 {
            state.previousVersion = nil
            state.currentVersion = nil
            state.pendingVersion = nil
            state.candidateToVerify = nil
            persist()
        }
    }

    var currentVersion: String { state.currentVersion ?? Self.bundleContentVersion }
    var lastCheckDate: Date? { state.lastCheck }
    var pendingVersion: String? { state.pendingVersion }
    var candidateToVerify: String? { state.candidateToVerify }

    func downloadedVersionDir(_ version: String) -> URL {
        versionsDir.appendingPathComponent(version, isDirectory: true)
    }

    /// WKWebView 创建前调用：pending 整版已校验落盘才切换。
    func applyPendingVersionAtLaunch() {
        guard let pending = state.pendingVersion else { return }
        let dir = downloadedVersionDir(pending)
        let index = dir.appendingPathComponent("index.html")
        guard isValidContentVersion(pending), fm.fileExists(atPath: index.path) else {
            state.pendingVersion = nil; persist(); return
        }
        state.previousVersion = state.currentVersion
        state.currentVersion = pending
        state.pendingVersion = nil
        state.candidateToVerify = pending
        persist()
    }

    /// 新版页面初始化后自检；不通过回退上一版（无上一版回包内版）并标记失败不再自动重试。
    func reportSelfTest(dataVersion: String, wordPoolCount: Int, engineReady: Bool, fatalError: Bool) {
        guard let candidate = state.candidateToVerify else { return }
        let metaURL = downloadedVersionDir(candidate).appendingPathComponent(".taiyu-version.json")
        let expected = (try? Data(contentsOf: metaURL))
            .flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: String] }?["dataVersion"]
        let passed = !fatalError && wordPoolCount > 0 && engineReady && expected == dataVersion
        state.candidateToVerify = nil
        if !passed {
            state.currentVersion = state.previousVersion
            state.previousVersion = nil
            markFailed(candidate)
            persist()
            pruneVersions()
            DispatchQueue.main.async { self.onRollback?() }
            return
        }
        persist()
        pruneVersions()
    }

    /// 自检 watchdog：新版启动后超时未上报视为失败回退。
    func armSelfTestWatchdog(timeout: TimeInterval = 25) {
        guard state.candidateToVerify != nil else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { [weak self] in
            guard let self, self.state.candidateToVerify != nil else { return }
            self.reportSelfTest(dataVersion: "", wordPoolCount: 0, engineReady: false, fatalError: true)
        }
    }

    func checkForUpdateInBackground() {
        if let last = state.lastCheck, Date().timeIntervalSince(last) < 6 * 3600 { return }
        run(manual: false, handler: nil)
    }

    func checkForUpdateManually(handler: @escaping (UpdateStatus) -> Void) {
        run(manual: true, handler: handler)
    }

    func statusDictionary(stateName: String, progress: Double = 0) -> [String: Any] {
        var dict: [String: Any] = [
            "state": stateName,
            "currentVersion": currentVersion,
            "progress": progress,
        ]
        if let pending = state.pendingVersion { dict["pendingVersion"] = pending }
        if let last = state.lastCheck {
            dict["lastCheck"] = ISO8601DateFormatter().string(from: last)
        }
        return dict
    }

    private func run(manual: Bool, handler: ((UpdateStatus) -> Void)?) {
        queue.async {
            guard !self.taskRunning else { handler?(.failed(reason: "更新任务正在进行")); return }
            self.taskRunning = true
            self.statusHandler = handler
            defer { self.taskRunning = false; self.statusHandler = nil }
            do {
                let manifest = try self.fetchManifest()
                try self.validate(manifest)
                self.state.lastCheck = Date(); self.persist()
                if self.compareVersions(self.shellVersion, manifest.minShellVersion) < 0 {
                    self.emit(.shellTooOld(requiredShell: manifest.minShellVersion)); return
                }
                if manifest.contentVersion == self.state.pendingVersion {
                    self.emit(.readyToApply(version: manifest.contentVersion)); return
                }
                if compareContentVersions(manifest.contentVersion, self.currentVersion) <= 0 {
                    self.emit(.upToDate); return
                }
                if self.isFailed(manifest.contentVersion) {
                    self.emit(.failed(reason: "该版本此前校验失败，已暂停自动重试")); return
                }
                // 先算需下载字节（可复用当前版/包内版同哈希文件），大包蜂窝下推迟。
                let oldRoot = self.activeContentRoot()
                var downloadBytes: Int64 = 0
                for file in manifest.files where !self.reusable(file, in: oldRoot) {
                    downloadBytes += file.size
                }
                if downloadBytes > 5 * 1024 * 1024, self.isExpensiveNetwork() {
                    self.emit(.deferredCellular); return
                }
                let target = self.stagingDir.appendingPathComponent(manifest.contentVersion, isDirectory: true)
                try? self.fm.removeItem(at: target)
                try self.fm.createDirectory(at: target, withIntermediateDirectories: true)
                let total = max(1, manifest.files.reduce(Int64(0)) { $0 + $1.size })
                var completed: Int64 = 0
                for file in manifest.files {
                    let relative = try self.safeRelativePath(file.path)
                    let destination = target.appendingPathComponent(relative)
                    try self.fm.createDirectory(at: destination.deletingLastPathComponent(),
                                                withIntermediateDirectories: true)
                    if self.reusable(file, in: oldRoot), let oldRoot {
                        try self.fm.copyItem(at: oldRoot.appendingPathComponent(relative), to: destination)
                    } else {
                        let url = self.base.appendingPathComponent(manifest.contentVersion)
                            .appendingPathComponent(relative)
                        guard url.host == "taiyu-cards.pages.dev", url.scheme == "https" else {
                            throw UpdaterError.unsafeURL
                        }
                        let bytes = try self.fetch(url, maxBytes: 32 * 1024 * 1024, timeout: 60)
                        guard Int64(bytes.count) == file.size,
                              self.sha256(bytes) == file.sha256.lowercased() else {
                            throw UpdaterError.hashMismatch(file.path)
                        }
                        try bytes.write(to: destination, options: .atomic)
                    }
                    completed += file.size
                    self.emit(.downloading(progress: min(1, Double(completed) / Double(total))))
                }
                let metadata: [String: String] = [
                    "contentVersion": manifest.contentVersion,
                    "dataVersion": manifest.dataVersion,
                ]
                try JSONSerialization.data(withJSONObject: metadata, options: [.sortedKeys])
                    .write(to: target.appendingPathComponent(".taiyu-version.json"), options: .atomic)
                // 整版校验通过才从 staging 原子移入 versions 并记 pending。
                let dest = self.downloadedVersionDir(manifest.contentVersion)
                try? self.fm.removeItem(at: dest)
                try self.fm.moveItem(at: target, to: dest)
                self.state.pendingVersion = manifest.contentVersion
                self.persist()
                self.emit(.readyToApply(version: manifest.contentVersion))
            } catch {
                self.state.lastCheck = Date(); self.persist()
                self.emit(.failed(reason: error.localizedDescription))
            }
        }
    }

    private enum UpdaterError: LocalizedError {
        case invalidManifest, unsafeURL, hashMismatch(String), invalidPath(String), httpStatus(Int), tooLarge
        var errorDescription: String? {
            switch self {
            case .invalidManifest: return "版本清单无效"
            case .unsafeURL: return "更新地址不安全"
            case .hashMismatch(let p): return "文件校验失败：\(p)"
            case .invalidPath(let p): return "文件路径无效：\(p)"
            case .httpStatus(let c): return "服务器返回 \(c)"
            case .tooLarge: return "更新文件过大"
            }
        }
    }

    private func fetchManifest() throws -> Manifest {
        let data = try fetch(manifestURL, maxBytes: 1024 * 1024, timeout: 25)
        return try JSONDecoder().decode(Manifest.self, from: data)
    }

    private func fetch(_ url: URL, maxBytes: Int, timeout: TimeInterval) throws -> Data {
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = timeout
        let semaphore = DispatchSemaphore(value: 0)
        var result: Data?; var status = 0; var failure: Error?
        URLSession.shared.dataTask(with: request) { data, response, error in
            result = data
            status = (response as? HTTPURLResponse)?.statusCode ?? 0
            failure = error
            semaphore.signal()
        }.resume()
        semaphore.wait()
        if let failure { throw failure }
        guard (200...299).contains(status) else { throw UpdaterError.httpStatus(status) }
        guard let result else { throw UpdaterError.invalidManifest }
        guard result.count <= maxBytes else { throw UpdaterError.tooLarge }
        return result
    }

    private func isExpensiveNetwork() -> Bool {
        let monitor = NWPathMonitor()
        let semaphore = DispatchSemaphore(value: 0)
        var expensive = false
        monitor.pathUpdateHandler = { path in
            expensive = path.isExpensive || path.isConstrained
            semaphore.signal()
        }
        monitor.start(queue: DispatchQueue(label: "taiyu.path"))
        _ = semaphore.wait(timeout: .now() + 2)
        monitor.cancel()
        return expensive
    }

    private func reusable(_ file: ManifestFile, in root: URL?) -> Bool {
        guard let root, let relative = try? safeRelativePath(file.path) else { return false }
        let url = root.appendingPathComponent(relative)
        guard let data = try? Data(contentsOf: url), Int64(data.count) == file.size else { return false }
        return sha256(data) == file.sha256.lowercased()
    }

    private func validate(_ manifest: Manifest) throws {
        guard isValidContentVersion(manifest.contentVersion),
              manifest.dataVersion.range(of: "^[A-Za-z0-9._-]{1,64}$", options: .regularExpression) != nil,
              manifest.minShellVersion.range(of: "^[0-9]+(\\.[0-9]+){0,2}$", options: .regularExpression) != nil,
              !manifest.files.isEmpty, manifest.files.count <= 200 else {
            throw UpdaterError.invalidManifest
        }
        var seen = Set<String>()
        var total: Int64 = 0
        for file in manifest.files {
            _ = try safeRelativePath(file.path)
            guard file.size >= 0, file.size <= 32 * 1024 * 1024,
                  file.sha256.range(of: "^[0-9a-fA-F]{64}$", options: .regularExpression) != nil,
                  seen.insert(file.path).inserted else { throw UpdaterError.invalidManifest }
            total += file.size
        }
        guard total <= 64 * 1024 * 1024,
              seen.contains("index.html"), seen.contains("assets/data.js") else {
            throw UpdaterError.invalidManifest
        }
    }

    func isValidContentVersion(_ v: String) -> Bool {
        v.range(of: "^[0-9]{8}-[0-9]{1,4}$", options: .regularExpression) != nil
    }

    private func safeRelativePath(_ path: String) throws -> String {
        guard !path.isEmpty, !path.hasPrefix("/"), !path.contains("\\"), !path.contains(":"),
              !path.hasPrefix("assets/audio/") else { throw UpdaterError.invalidPath(path) }
        let parts = path.split(separator: "/", omittingEmptySubsequences: false)
        guard parts.allSatisfy({ !$0.isEmpty && $0 != ".." && $0 != "." }) else {
            throw UpdaterError.invalidPath(path)
        }
        return path
    }

    private func sha256(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    /// 当前内容根：已下载当前版目录；无则包内 Resources（参与增量复用）。
    func activeContentRoot() -> URL? {
        if let cur = state.currentVersion {
            let dir = downloadedVersionDir(cur)
            if fm.fileExists(atPath: dir.appendingPathComponent("index.html").path) { return dir }
        }
        return Bundle.main.resourceURL
    }

    private func compareVersions(_ a: String, _ b: String) -> Int {
        let aa = a.split(separator: ".").compactMap { Int($0) }
        let bb = b.split(separator: ".").compactMap { Int($0) }
        for i in 0..<max(aa.count, bb.count) {
            let x = i < aa.count ? aa[i] : 0
            let y = i < bb.count ? bb[i] : 0
            if x != y { return x < y ? -1 : 1 }
        }
        return 0
    }

    private func failedVersions() -> Set<String> {
        (try? JSONDecoder().decode(Set<String>.self, from: Data(contentsOf: failuresURL))) ?? []
    }
    private func isFailed(_ v: String) -> Bool { failedVersions().contains(v) }
    private func markFailed(_ v: String) {
        var values = failedVersions(); values.insert(v)
        if let data = try? JSONEncoder().encode(values) {
            try? data.write(to: failuresURL, options: .atomic)
        }
    }
    private func persist() {
        if let data = try? JSONEncoder().encode(state) {
            try? data.write(to: stateURL, options: .atomic)
        }
    }
    private func emit(_ status: UpdateStatus) {
        let handler = statusHandler
        DispatchQueue.main.async { handler?(status) }
    }
    private func pruneVersions() {
        let keep = Set([state.currentVersion, state.previousVersion, state.pendingVersion].compactMap { $0 })
        guard let dirs = try? fm.contentsOfDirectory(at: versionsDir, includingPropertiesForKeys: nil) else { return }
        for dir in dirs where !keep.contains(dir.lastPathComponent) {
            try? fm.removeItem(at: dir)
        }
    }
}

func compareContentVersions(_ a: String, _ b: String) -> Int {
    func parts(_ v: String) -> [Int] { v.split(separator: "-").compactMap { Int($0) } }
    let aa = parts(a), bb = parts(b)
    for i in 0..<max(aa.count, bb.count) {
        let x = i < aa.count ? aa[i] : 0
        let y = i < bb.count ? bb[i] : 0
        if x != y { return x < y ? -1 : 1 }
    }
    return 0
}

/// 内容文件解析：已下载当前版优先，缺文件回包内兜底；路径穿越防护。
struct TaiyuContentProvider {
    func fileURL(forRelativePath path: String) -> URL? {
        let fm = FileManager.default
        let parts = path.split(separator: "/", omittingEmptySubsequences: false)
        guard !path.isEmpty, !path.hasPrefix("/"), !path.contains("\\"),
              parts.allSatisfy({ !$0.isEmpty && $0 != ".." && $0 != "." }) else { return nil }
        if let root = ContentUpdateManager.shared.activeContentRoot() {
            let candidate = root.appendingPathComponent(path).standardizedFileURL
            if candidate.path.hasPrefix(root.standardizedFileURL.path + "/"),
               fm.fileExists(atPath: candidate.path) {
                return candidate
            }
        }
        return Bundle.main.resourceURL?.appendingPathComponent(path)
    }
}
