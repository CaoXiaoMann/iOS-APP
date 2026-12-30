import SwiftUI
import WebKit

/// 承载 Z210+ 网页内容层（热更新目录优先且不得低于内置版；包内 Resources/www/ 兜底），
/// 离线且无本地包时显示内置重试页不白屏。
///
/// 关键修复：
/// 1) 强经 Coordinator 转发（不再用容易失活的 [weak webView] 闭包），带 pendingTab 队列 + 错误日志回传 + ack 握手；
/// 2) 页面 didFinish 后重发 __taiyuNativeTabReady(true) 防止底部出现网页 Tab 栏残影，并补发挂起点击；
/// 3) 禁用 WKWebView 意外缩放（min/max zoomScale = 1.0），contentInsetAdjustmentBehavior = .never 由 SwiftUI 统一管安全区；
/// 4) 新增 taiyuStorage 桥（info/export/import）用于 origin 切换（file:// vs https://）下的学习记录备份与迁移兜底。
struct WebContainerView: UIViewRepresentable {
    static let messageHandlerNames = [
        "taiyuTab", "taiyuUpdate", "taiyuAudio", "taiyuHaptic",
        "taiyuAudioDiag", "taiyuStorage", "taiyuTheme",
    ]

    @EnvironmentObject private var appState: AppState

    func makeCoordinator() -> Coordinator { Coordinator(appState: appState) }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default() // 同 bundle id 覆盖安装保留容器数据
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []

        let ucc = cfg.userContentController
        // 2.0.2 新增 taiyuTheme：网页 applyTheme 早已上报 {theme,dark,chrome}，
        // 旧壳未注册此 handler 导致顶部原生底色不跟随（白带根因之一）。
        // 使用 WeakScriptMessageHandler 避免 userContentController -> Coordinator 强引用环。
        let proxy = WeakScriptMessageHandler(target: context.coordinator)
        for name in Self.messageHandlerNames {
            ucc.add(proxy, name: name)
        }
        // 文档开始注入原生标志：网页 head 首帧即加 native-app 类（页面底色 var(--bg)
        // 与原生 chrome 同色、无环境光异色带），并据此走 App 内音频/接口口径。
        // 2.0.1 未注入，网页一直按普通浏览器口径运行。
        let shellVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "2.0.3"
        ucc.addUserScript(WKUserScript(
            source: "window.__taiyuNativeApp = true; window.__taiyuShellVersion = '\(shellVersion)';",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))

        let webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = context.coordinator
        // 底色与网页 chrome 同色：滚动回弹/键盘收起/页面未绘完都不露白
        let chrome = appState.chromeUIColorOrFallback(
            systemDark: webView.traitCollection.userInterfaceStyle == .dark)
        webView.isOpaque = true
        webView.backgroundColor = chrome
        webView.scrollView.backgroundColor = chrome
        webView.underPageBackgroundColor = chrome
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = true
        webView.scrollView.minimumZoomScale = 1.0
        webView.scrollView.maximumZoomScale = 1.0
        webView.scrollView.showsHorizontalScrollIndicator = false
        context.coordinator.webView = webView

        let coord = context.coordinator
        appState.webCallbackOwner = ObjectIdentifier(coord)
        appState.onSelectTabFromNative = { [weak coord] tab in
            coord?.dispatchTabToWeb(tab)
        }
        appState.keyboard.onChange = { [weak coord] visible, height in
            coord?.dispatchKeyboardToWeb(visible: visible, height: height)
        }
        appState.hotUpdater.onStatus = { [weak coord] payload in
            coord?.dispatchUpdateStatusToWeb(payload)
        }
        appState.hotUpdater.onRollback = { [weak coord] in
            coord?.reloadActiveContent()
        }

        coord.reloadActiveContent()
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.webView = uiView
        context.coordinator.applyChromeBackground(to: uiView)
    }

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        let ucc = uiView.configuration.userContentController
        for name in Self.messageHandlerNames {
            ucc.removeScriptMessageHandler(forName: name)
        }
        coordinator.detachCallbacks()
    }

    private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
        weak var target: WKScriptMessageHandler?
        init(target: WKScriptMessageHandler) { self.target = target }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            target?.userContentController(userContentController, didReceive: message)
        }
    }

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let appState: AppState
        weak var webView: WKWebView?
        private var isPageLoaded = false
        private var pendingTab: AppTab?
        private var lastAttemptedTab: AppTab?
        private var tabDispatchAttempts = 0

        func detachCallbacks() {
            // 身份校验：新 Coordinator 已接管时，旧视图 dismantle 不得误清新回调
            guard appState.webCallbackOwner == ObjectIdentifier(self) else { return }
            appState.webCallbackOwner = nil
            appState.onSelectTabFromNative = nil
            appState.keyboard.onChange = nil
            appState.hotUpdater.onStatus = nil
            appState.hotUpdater.onRollback = nil
        }

        private var backupURL: URL {
            let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("TaiyuContent", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            return dir.appendingPathComponent("learning-backup.json")
        }

        init(appState: AppState) { self.appState = appState }

        /// 网页主题变化后同步 WebView/滚动区/窗口底色与界面风格（状态栏文字、键盘外观）。
        func applyChromeBackground(to webView: WKWebView) {
            let systemDark = webView.traitCollection.userInterfaceStyle == .dark
            let chrome = appState.chromeUIColorOrFallback(systemDark: systemDark)
            if webView.backgroundColor != chrome { webView.backgroundColor = chrome }
            if webView.scrollView.backgroundColor != chrome { webView.scrollView.backgroundColor = chrome }
            if webView.underPageBackgroundColor != chrome { webView.underPageBackgroundColor = chrome }
            // 仅站内强制浅/深时钉界面风格；跟随系统时放开，让系统深浅直达网页
            if let scheme = appState.preferredScheme {
                webView.window?.overrideUserInterfaceStyle = scheme == .dark ? .dark : .light
            } else if let window = webView.window, window.overrideUserInterfaceStyle != .unspecified {
                window.overrideUserInterfaceStyle = .unspecified
            }
        }

        func reloadActiveContent() {
            guard let webView else { return }
            isPageLoaded = false
            if let dir = appState.hotUpdater.activeContentDir(),
               FileManager.default.fileExists(atPath: dir.appendingPathComponent("index.html").path) {
                webView.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
                return
            }
            if let url = URL(string: "https://taiyu-cards.pages.dev/") {
                webView.load(URLRequest(url: url))
            } else {
                showOfflineFallback(in: webView)
            }
        }

        func dispatchTabToWeb(_ tab: AppTab) {
            if lastAttemptedTab != tab {
                lastAttemptedTab = tab
                tabDispatchAttempts = 0
            }
            guard let webView, isPageLoaded else {
                pendingTab = tab
                return
            }
            let escaped = tab.rawValue
            let js = """
            (function(){
              try {
                if (typeof window.__taiyuSelectTab !== 'function') {
                  return { ok: false, reason: 'missing_fn' };
                }
                var ret = window.__taiyuSelectTab('\(escaped)');
                return { ok: true, tab: '\(escaped)', ret: ret === undefined ? null : String(ret) };
              } catch (e) {
                return { ok: false, reason: String((e && e.message) || e) };
              }
            })()
            """
            webView.evaluateJavaScript(js) { [weak self] result, error in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    if let error {
                        NSLog("[ThaiCards] Tab JS error (%@): %@", escaped, error.localizedDescription)
                        self.pendingTab = tab
                        return
                    }
                    if let dict = result as? [String: Any], (dict["ok"] as? Bool) == true {
                        self.pendingTab = nil
                        self.tabDispatchAttempts = 0
                        self.appState.handleWebTabAck(tab: escaped)
                    } else {
                        let reason = (result as? [String: Any])?["reason"] as? String ?? "unknown"
                        NSLog("[ThaiCards] Tab JS returned not-ok (%@): %@", escaped, reason)
                        if reason == "missing_fn" {
                            // 页面已 didFinish 但切 Tab 函数尚未就绪（脚本迟到）：
                            // 有限次延迟重试，逐点切换不丢；仍失败保留 pending 待下次 didFinish
                            self.pendingTab = tab
                            self.tabDispatchAttempts += 1
                            if self.tabDispatchAttempts <= 5 {
                                let attempt = self.tabDispatchAttempts
                                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4 * Double(attempt)) { [weak self] in
                                    guard let self, self.pendingTab == tab else { return }
                                    self.pendingTab = nil
                                    self.dispatchTabToWeb(tab)
                                }
                            }
                        }
                    }
                }
            }
        }

        func dispatchKeyboardToWeb(visible: Bool, height: CGFloat) {
            guard let webView else { return }
            let js = "window.__taiyuKeyboard && window.__taiyuKeyboard({visible:\(visible),height:\(Int(height))});"
            webView.evaluateJavaScript(js) { _, error in
                if let error {
                    NSLog("[ThaiCards] Keyboard JS error: %@", error.localizedDescription)
                }
            }
        }

        func dispatchUpdateStatusToWeb(_ payload: [String: Any]) {
            guard let webView,
                  let data = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: data, encoding: .utf8) else { return }
            webView.evaluateJavaScript("window.__taiyuUpdateStatus && window.__taiyuUpdateStatus(\(json));") { _, error in
                if let error {
                    NSLog("[ThaiCards] UpdateStatus JS error: %@", error.localizedDescription)
                }
            }
        }

        private func injectStorageInfoAndTabReady(in webView: WKWebView) {
            let isBundled = appState.hotUpdater.isUsingBundledContent
            let curVer = appState.hotUpdater.currentVersion
            let hasBackup = FileManager.default.fileExists(atPath: backupURL.path)
            let info: [String: Any] = [
                "contentVersion": curVer,
                "isBundled": isBundled,
                "hasNativeBackup": hasBackup,
            ]
            if let data = try? JSONSerialization.data(withJSONObject: info),
               let json = String(data: data, encoding: .utf8) {
                webView.evaluateJavaScript("window.__taiyuStorageInfo = \(json);", completionHandler: nil)
            }
            webView.evaluateJavaScript("window.__taiyuNativeTabReady && window.__taiyuNativeTabReady(true);", completionHandler: nil)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            isPageLoaded = true
            injectStorageInfoAndTabReady(in: webView)
            if let queued = pendingTab {
                pendingTab = nil
                dispatchTabToWeb(queued)
            }
        }

        func showOfflineFallback(in webView: WKWebView) {
            let html = """
            <!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
            <style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
            font-family:-apple-system,sans-serif;background:#FBF8F1;color:#262019;text-align:center;padding:24px}
            @media (prefers-color-scheme: dark){body{background:#000;color:#f5efe4}}
            button{margin-top:16px;padding:12px 28px;border:0;border-radius:14px;background:#007AFF;color:#fff;font-size:16px}</style>
            </head><body><div><h2>暂时无法加载内容</h2><p>请检查网络连接后重试。</p>
            <button onclick="try{window.webkit.messageHandlers.taiyuUpdate.postMessage({action:'reload'})}catch(e){location.href='https://taiyu-cards.pages.dev/'}">重试</button></div></body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
        }

        /// 外链（非本站 https / 非 file）交系统浏览器打开，不把 App 页面顶掉且无返回路；
        /// tel:/mailto: 同理。站内与本地内容正常放行。
        private func isAllowedLocalFileURL(_ url: URL) -> Bool {
            let path = url.standardizedFileURL.path
            var allowedRoots: [String] = []
            if let bundleRes = Bundle.main.resourceURL?.standardizedFileURL.path {
                allowedRoots.append(bundleRes.hasSuffix("/") ? bundleRes : bundleRes + "/")
            }
            let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("TaiyuContent", isDirectory: true).standardizedFileURL.path
            allowedRoots.append(appSupport.hasSuffix("/") ? appSupport : appSupport + "/")
            return allowedRoots.contains { path.hasPrefix($0) }
        }

        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else { decisionHandler(.allow); return }
            if url.scheme == "about" { decisionHandler(.allow); return }
            if url.isFileURL {
                decisionHandler(isAllowedLocalFileURL(url) ? .allow : .cancel)
                return
            }
            if url.scheme == "https", url.host == "taiyu-cards.pages.dev" {
                decisionHandler(.allow); return
            }
            let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
            if url.scheme == "tel" || url.scheme == "mailto" || url.scheme == "sms"
                || navigationAction.navigationType == .linkActivated
                || (isMainFrame && (url.scheme == "http" || url.scheme == "https")) {
                UIApplication.shared.open(url)
                decisionHandler(.cancel); return
            }
            decisionHandler(.allow)
        }

        /// WebContent 进程被系统回收（内存压力）后自动重载当前内容，不留白屏。
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            NSLog("[ThaiCards] WebContent process terminated, reloading")
            reloadActiveContent()
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            // 主动取消（外链拦截/快速重载）的 -999 不是加载失败，不闪离线页
            if (error as NSError).code == NSURLErrorCancelled { return }
            isPageLoaded = false
            showOfflineFallback(in: webView)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            isPageLoaded = false
            showOfflineFallback(in: webView)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame else { return }
            let body = (message.body as? [String: Any]) ?? [:]
            switch message.name {
            case "taiyuTab":
                let action = body["action"] as? String ?? "sync"
                if action == "hello" {
                    if let webView { injectStorageInfoAndTabReady(in: webView) }
                    return
                }
                if action == "ack" {
                    appState.handleWebTabAck(tab: body["tab"] as? String)
                    return
                }
                let tab = body["tab"] as? String
                let visible = body["visible"] as? Bool ?? true
                let badge = body["badge"] as? Int ?? 0
                appState.handleWebTabSync(tab: tab, visible: visible, badge: badge)

            case "taiyuUpdate":
                let action = body["action"] as? String ?? "status"
                if action == "reload" {
                    reloadActiveContent()
                } else if action == "check" {
                    Task { await appState.hotUpdater.checkForUpdate(manual: true) }
                } else if action == "selftest" {
                    let count = body["wordPoolCount"] as? Int ?? 0
                    let engineReady = body["engineReady"] as? Bool ?? false
                    let fatal = body["fatalError"] as? Bool ?? false
                    appState.hotUpdater.reportSelfTest(wordPoolCount: count, engineReady: engineReady, fatalError: fatal)
                } else {
                    var payload: [String: Any] = [
                        "state": appState.hotUpdater.stateName,
                        "currentVersion": appState.hotUpdater.currentVersion,
                        "progress": appState.hotUpdater.progress,
                    ]
                    if let stage = appState.hotUpdater.lastStage { payload["stage"] = stage }
                    if let reason = appState.hotUpdater.lastReason { payload["reason"] = reason }
                    if let lastCheck = appState.hotUpdater.lastCheckISO { payload["lastCheck"] = lastCheck }
                    appState.hotUpdater.onStatus?(payload)
                }

            case "taiyuStorage":
                let action = body["action"] as? String ?? "info"
                if action == "export", let jsonStr = body["payload"] as? String,
                   let data = jsonStr.data(using: .utf8) {
                    try? data.write(to: backupURL, options: .atomic)
                } else if action == "import",
                          let data = try? Data(contentsOf: backupURL),
                          let jsonStr = String(data: data, encoding: .utf8),
                          let encoded = try? JSONSerialization.data(withJSONObject: [jsonStr]),
                          let literal = String(data: encoded, encoding: .utf8) {
                    // 备份内容以 JSON 字符串字面量传入（网页侧 JSON.parse），
                    // 不把文件内容当 JS 源码拼接，避免损坏备份注入脚本
                    webView?.evaluateJavaScript("window.__taiyuRestoreBackup && window.__taiyuRestoreBackup(\(literal)[0]);", completionHandler: nil)
                } else if let webView {
                    injectStorageInfoAndTabReady(in: webView)
                }

            case "taiyuAudio":
                NativeBridges.handleAudio(body)

            case "taiyuHaptic":
                // 只认带 source 的对象消息；旧网页 Tab 栏发的字符串 "light" 一律忽略（Tab 不震动）
                NativeBridges.handleHaptic(body)

            case "taiyuTheme":
                let dark = body["dark"] as? Bool
                    ?? ((body["theme"] as? String) == "dark")
                appState.handleWebTheme(dark: dark, chromeHex: body["chrome"] as? String, mode: body["theme"] as? String)
                if let webView { applyChromeBackground(to: webView) }

            case "taiyuAudioDiag":
                let diag = NativeBridges.audioDiagnostics()
                if let data = try? JSONSerialization.data(withJSONObject: diag),
                   let json = String(data: data, encoding: .utf8) {
                    webView?.evaluateJavaScript("window.__taiyuAudioDiagResult && window.__taiyuAudioDiagResult(\(json));", completionHandler: nil)
                }

            default:
                break
            }
        }
    }
}
