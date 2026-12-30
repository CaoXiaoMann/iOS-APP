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
    @EnvironmentObject private var appState: AppState

    func makeCoordinator() -> Coordinator { Coordinator(appState: appState) }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default() // 同 bundle id 覆盖安装保留容器数据
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []

        let ucc = cfg.userContentController
        for name in ["taiyuTab", "taiyuUpdate", "taiyuAudio", "taiyuHaptic", "taiyuAudioDiag", "taiyuStorage"] {
            ucc.add(context.coordinator, name: name)
        }

        let webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = true
        webView.scrollView.minimumZoomScale = 1.0
        webView.scrollView.maximumZoomScale = 1.0
        webView.scrollView.showsHorizontalScrollIndicator = false
        context.coordinator.webView = webView

        let coord = context.coordinator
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
    }

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let appState: AppState
        weak var webView: WKWebView?
        private var isPageLoaded = false
        private var pendingTab: AppTab?

        private var backupURL: URL {
            let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("TaiyuContent", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            return dir.appendingPathComponent("learning-backup.json")
        }

        init(appState: AppState) { self.appState = appState }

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
                        self.appState.handleWebTabAck(tab: escaped)
                    } else {
                        let reason = (result as? [String: Any])?["reason"] as? String ?? "unknown"
                        NSLog("[ThaiCards] Tab JS returned not-ok (%@): %@", escaped, reason)
                        if reason == "missing_fn" {
                            self.pendingTab = tab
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
            button{margin-top:16px;padding:12px 28px;border:0;border-radius:14px;background:#007AFF;color:#fff;font-size:16px}</style>
            </head><body><div><h2>暂时无法加载内容</h2><p>请检查网络连接后重试。</p>
            <button onclick="location.href='https://taiyu-cards.pages.dev/'">重试</button></div></body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            isPageLoaded = false
            showOfflineFallback(in: webView)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            isPageLoaded = false
            showOfflineFallback(in: webView)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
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
                if action == "check" {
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
                          let jsonStr = String(data: data, encoding: .utf8) {
                    webView?.evaluateJavaScript("window.__taiyuRestoreBackup && window.__taiyuRestoreBackup(\(jsonStr));", completionHandler: nil)
                } else if let webView {
                    injectStorageInfoAndTabReady(in: webView)
                }

            case "taiyuAudio":
                NativeBridges.handleAudio(body)

            case "taiyuHaptic":
                NativeBridges.handleHaptic(body)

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
