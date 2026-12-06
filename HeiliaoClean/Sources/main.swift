// HeiliaoClean - 单文件入口
// 加载 heiliao.com 网页版 + 注入去广告脚本
// 目标效果：全屏、无地址栏、无广告、横向宽卡布局（网页版原生样式）

import UIKit
import WebKit

// ============================================================
// 去广告注入脚本（与 Surge web-v8.js 逻辑一致，内置到 App 里）
// ============================================================
let AD_BLOCK_JS = """
<script id="hc-kill-ads">
(function(){
  var AD_RE=/约炮|直约|情趣|春药|乖乖水|娱乐城|棋牌|开元|PG电子|直营|博彩|彩票|性药|催情|同城速配|迷翻|最新网址|立即抢|速配/i;
  var AD_LINK_RE=/(9521|3223|8319|9212|0158|95\\.gg|\\.bet\\/|\\.cc\\/|\\.gg\\/|gwul\\d+\\.vip|y2e1z9x3|28913743|edxpg29|hlwi\\d+\\.com|ngazdwbw\\.cc|decgawrn\\.cc|bqaiygzk\\.cc|bestebft\\.cc|gliqgvog\\.cc|glmvotmp\\.cc|cghhqca\\.cc|kvlwnotoh\\.cc|dxr36\\.com|zydjznect\\.cc)/i;
  // 广告图：/upload_01/ 全路径（正文缩略图在 /upload/upload/，不受影响）
  var AD_IMG_RE=/pic\\.vojggi\\.cn\\/upload_01\\//i;
  function kill(){
    var d=document;
    // 1. 应用内嵌广告容器直接删
    d.querySelectorAll('.addbox,.add-box,.add_box,.add-to-home,.addhome,.addhome-bar,.addhome-banner,.download-banner,.pwa-banner,.pwa-install,.install-app,#addbox,.bottom-banner,.fixed-bottom,.van-popup--center').forEach(function(e){e.remove()});
    // 2. 弹窗：内容含广告关键词则删
    d.querySelectorAll('.van-popup,.van-overlay').forEach(function(e){
      var t=(e.innerText||'').slice(0,200);
      if(AD_RE.test(t))e.remove();
    });
    // 3. 广告外链：删链接及其包裹容器
    d.querySelectorAll('a[href]').forEach(function(a){
      if(!AD_LINK_RE.test(a.href))return;
      var p=a;
      for(var i=0;i<3;i++){
        if(p&&p.parentElement&&p.parentElement!==d.body&&p.parentElement.tagName!=='HTML'){
          var c=(p.parentElement.innerHTML||'').slice(0,300);
          if(AD_RE.test(c)||/ad|banner|box|float|fixed/i.test(p.parentElement.className||''))p=p.parentElement;
          else break;
        } else break;
      }
      p.remove();
    });
    // 4. 广告图：删 <img> 及其两层父容器
    d.querySelectorAll('img[src]').forEach(function(im){
      var s=im.getAttribute('src')||'';
      if(!AD_IMG_RE.test(s))return;
      var p=im;
      for(var i=0;i<2;i++){if(p&&p.parentElement&&p.parentElement.tagName!=='BODY'&&p.parentElement.tagName!=='HTML')p=p.parentElement}
      p.remove();
    });
  }
  kill();
  setInterval(kill,400);
})();
</script>
"""

let AD_BLOCK_CSS = """
<style id="hc-kill-ads-css">
.addbox,.add-box,.add_box,.add-to-home,.addhome,.addhome-bar,.addhome-banner,
.add-to-desktop-overlay,.download-banner,.download-bar,.app-download,.pwa-banner,
.pwa-install,.install-app,.install-bar,#addbox,.bottom-banner,.bottom-bar,.fixed-bottom,
.van-popup--center,.van-overlay,.popup-wrapper,.popup-panel
{display:none !important;visibility:hidden !important;opacity:0 !important;height:0 !important;}
</style>
"""

// ============================================================
// WKWebView 配置：UA 伪装 + 允许跨源
// ============================================================
final class AdWebView: WKWebView {
    override func load(request: URLRequest) {
        super.load(request)
    }
}

// ============================================================
// 主控制器
// ============================================================
final class WebViewController: UIViewController, WKNavigationDelegate {
    private var webView: WKWebView!
    private let homeURL = URL(string: "https://www.heiliao.com/")!

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        cfg.defaultWebpagePreferences = prefs
        // 移动端 UA，让站点返回手机版（横向宽卡列表）
        cfg.applicationNameForUserAgent = "HeiliaoClean"

        webView = WKWebView(frame: .zero, configuration: cfg)
        webView.navigationDelegate = self
        webView.isInspectable = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        viewWillAppearAnimated(true)
    }

    private func viewWillAppearAnimated(_ animated: Bool) {
        webView.scrollView.contentInset = UIEdgeInsets(
            top: view.safeAreaInsets.top, left: 0,
            bottom: view.safeAreaInsets.bottom, right: 0)
        webView.load(URLRequest(url: homeURL))
        // 长按返回按钮 → 回首页
        navigationController?.toolbar?.isHidden = false
    }

    // 每次导航完成后注入去广告脚本
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript(AD_BLOCK_CSS + AD_BLOCK_JS) { _, _ in }
    }

    // 拦截广告图片请求（Surge 之外的第二道防线）
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url, url.absoluteString.contains("pic.vojggi.cn/upload_01/") {
            decisionHandler(.cancel)   // 广告图直接拦
            return
        }
        decisionHandler(.allow)
    }

    // 外部链接一律在本站内打开
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(.allow)
    }
}

// ============================================================
// 根控制器（状态栏 + 深色外观）
// ============================================================
final class RootViewController: UINavigationController {
    override func viewDidLoad() {
        super.viewDidLoad()
        setNavigationBarHidden(true, animated: false)
    }
}

// ============================================================
// AppDelegate
// ============================================================
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let win = UIWindow(frame: UIScreen.main.bounds)
        let root = RootViewController(rootViewController: WebViewController())
        win.rootViewController = root
        win.backgroundColor = .black
        win.overrideUserInterfaceStyle = .dark
        win.makeKeyAndVisible()
        window = win
        return true
    }
    func application(_ application: UIApplication,
                     configurationForConnecting connecting: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        UISceneConfiguration(name: "Default", sessionRole: connecting.role)
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv,
                  NSStringFromClass(AppDelegate.self), nil)