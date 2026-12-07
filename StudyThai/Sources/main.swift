// StudyThai - 网页版打包壳
// 全屏 WKWebView 加载包内 index.html（自包含单文件）
// 外观跟随系统（网页自带 prefers-color-scheme 与 safe-area 适配）

import UIKit
import WebKit

final class StudyViewController: UIViewController, WKNavigationDelegate {
    var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        let cfg = WKWebViewConfiguration()
        cfg.defaultWebpagePreferences.allowsContentJavaScript = true
        if #available(iOS 13.0, *) {
            cfg.defaultWebpagePreferences.allowsInlineMediaPlayback = true
        }

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = true
        view.addSubview(webView)

        loadLocalPage()
    }

    private func loadLocalPage() {
        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            // 允许读取包目录（自包含页面，无外部子资源）
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        } else if let path = Bundle.main.path(forResource: "index", withExtension: "html"),
                  let html = try? String(contentsOfFile: path, encoding: .utf8) {
            webView.loadHTMLString(html, baseURL: nil)
        }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .default }
}

final class RootViewController: UINavigationController {
    override func viewDidLoad() {
        super.viewDidLoad()
        setNavigationBarHidden(true, animated: false)
        navigationBar.barTintColor = .clear
        navigationBar.isTranslucent = true
    }
}

final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let win = UIWindow(frame: UIScreen.main.bounds)
        let root = RootViewController(rootViewController: StudyViewController())
        win.rootViewController = root
        win.backgroundColor = .systemBackground
        win.makeKeyAndVisible()
        window = win
        return true
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv,
                  nil, NSStringFromClass(AppDelegate.self))
