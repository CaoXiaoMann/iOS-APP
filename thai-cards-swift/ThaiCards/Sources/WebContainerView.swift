import SwiftUI
import WebKit

/// 承载 Z210 网页内容层（热更新目录优先，包内 Resources/www/ 兜底），
/// 离线且无本地包时显示内置重试页不白屏。
/// 桥接清单：taiyuTab / taiyuUpdate (含 selftest) / taiyuAudio / taiyuHaptic / taiyuAudioDiag。
struct WebContainerView: UIViewRepresentable {
    @EnvironmentObject private var appState: AppState

    func makeCoordinator() -> Coordinator { Coordinator(appState: appState) }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default() // 同 bundle id 覆盖安装自动保留 localStorage
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []

        let ucc = cfg.userContentController
        for name in ["taiyuTab", "taiyuUpdate", "taiyuAudio", "taiyuHaptic", "taiyuAudioDiag"] {
            ucc.add(context.coordinator, name: name)
        }

        let webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic
        webView.scrollView.bounces = true
        context.coordinator.webView = webView

        appState.onSelectTabFromNative = { [weak webView] tab in
            guard let webView else { return }
            webView.evaluateJavaScript("window.__taiyuSelectTab && window.__taiyuSelectTab('\(tab.rawValue)');")
        }
        appState.keyboard.onChange = { [weak webView] visible, height in
            guard let webView else { return }
            let js = "window.__taiyuKeyboard && window.__taiyuKeyboard({visible:\(visible),height:\(Int(height))});"
            webView.evaluateJavaScript(js)
        }
        appState.hotUpdater.onStatus = { [weak webView] payload in
            guard let webView,
                  let data = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: data, encoding: .utf8) else { return }
            webView.evaluateJavaScript("window.__taiyuUpdateStatus && window.__taiyuUpdateStatus(\(json));")
        }
        appState.hotUpdater.onRollback = { [weak webView] in
            guard let webView else { return }
            context.coordinator.loadContent(in: webView)
        }

        context.coordinator.loadContent(in: webView)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let appState: AppState
        weak var webView: WKWebView?

        init(appState: AppState) { self.appState = appState }

        func loadContent(in webView: WKWebView) {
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

        func showOfflineFallback(in webView: WKWebView) {
            let html = """
            <!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
            font-family:-apple-system,sans-serif;background:#FBF8F1;color:#262019;text-align:center;padding:24px}
            button{margin-top:16px;padding:12px 28px;border:0;border-radius:14px;background:#F97316;color:#fff;font-size:16px}</style>
            </head><body><div><h2>暂时无法加载内容</h2><p>请检查网络连接后重试。</p>
            <button onclick="location.href='https://taiyu-cards.pages.dev/'">重试</button></div></body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            showOfflineFallback(in: webView)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            showOfflineFallback(in: webView)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            let body = (message.body as? [String: Any]) ?? [:]
            switch message.name {
            case "taiyuTab":
                let action = body["action"] as? String ?? "sync"
                if action == "hello" {
                    webView?.evaluateJavaScript("window.__taiyuNativeTabReady && window.__taiyuNativeTabReady(true);")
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

            case "taiyuAudio":
                NativeBridges.handleAudio(body)

            case "taiyuHaptic":
                NativeBridges.handleHaptic(body)

            case "taiyuAudioDiag":
                let diag = NativeBridges.audioDiagnostics()
                if let data = try? JSONSerialization.data(withJSONObject: diag),
                   let json = String(data: data, encoding: .utf8) {
                    webView?.evaluateJavaScript("window.__taiyuAudioDiagResult && window.__taiyuAudioDiagResult(\(json));")
                }

            default:
                break
            }
        }
    }
}
