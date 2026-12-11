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

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(LocalSchemeHandler(), forURLScheme: "taiyu")
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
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
