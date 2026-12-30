import SwiftUI
import UIKit

@main
struct ThaiCardsApp: App {
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            AppRootView()
                .environmentObject(appState)
                .onAppear {
                    appState.bootstrap()
                }
        }
    }
}

enum AppTab: String, CaseIterable, Identifiable {
    case learn
    case search
    case typing
    case book
    case settings

    var id: String { rawValue }

    var title: String {
        switch self {
        case .learn: return "学习"
        case .search: return "查词"
        case .typing: return "练字"
        case .book: return "单词本"
        case .settings: return "设置"
        }
    }

    var systemImage: String {
        switch self {
        case .learn: return "book"
        case .search: return "magnifyingglass"
        case .typing: return "pencil.line"
        case .book: return "bookmark"
        case .settings: return "gearshape"
        }
    }
}

@MainActor
final class AppState: ObservableObject {
    @Published var selectedTab: AppTab = .learn
    @Published var isTabBarVisible: Bool = true
    @Published var bookBadgeCount: Int = 0
    /// 严格防双播：只有用户主动点击原生 Tab 才会递增对应 token，
    /// 网页回发 sync、ack、横竖屏、深浅色、键盘弹收均绝不改动 tapTokens。
    @Published private(set) var tapTokens: [AppTab: Int] = [:]
    /// 记录网页最近一次确认完成切换的 Tab（用于排查与自愈漏切）。
    @Published private(set) var lastAckedTab: AppTab?
    /// 原生点击后尚未被网页 ack 的 Tab：期间网页回发的旧 Tab sync 视为迟到回声，
    /// 只更新显隐/角标、不回拨选中态，避免滑块动画来回播两遍。
    private var pendingNativeTab: AppTab?
    private var pendingNativeTabAt: Date?
    private let pendingNativeTabTimeout: TimeInterval = 2.0

    /// 网页主题（taiyuTheme 桥）：nil 表示网页尚未上报，根视图先跟随系统深浅；
    /// 上报后原生背景/状态栏/Tab 材质一律以网页为准（站内强制浅/深也同步）。
    /// 上次主题持久化，冷启动首帧即用对色，不闪白/闪黑。
    @Published private(set) var webDark: Bool?
    @Published private(set) var chromeUIColor: UIColor?
    /// 网页主题模式 system/light/dark。只有站内强制 light/dark 时原生才覆盖
    /// 界面风格；system 时绝不覆盖，否则网页 prefers-color-scheme 被原生钉死、
    /// 系统切换深浅后页面与顶部一起停在旧色（死循环）。
    @Published private(set) var webThemeMode: String?

    init() {
        let d = UserDefaults.standard
        webThemeMode = d.string(forKey: "taiyu.themeMode")
        // 跟随系统时上次深浅可能已过期，首帧直接跟系统，等网页上报再校准
        if webThemeMode == "light" || webThemeMode == "dark" {
            if d.object(forKey: "taiyu.webDark") != nil {
                webDark = d.bool(forKey: "taiyu.webDark")
            }
            if let hex = d.string(forKey: "taiyu.chromeHex") {
                chromeUIColor = UIColor(taiyuHex: hex)
            }
        }
    }

    /// 供根视图 preferredColorScheme：仅强制模式返回非 nil。
    var preferredScheme: ColorScheme? {
        guard webThemeMode == "light" || webThemeMode == "dark",
              let webDark else { return nil }
        return webDark ? .dark : .light
    }

    /// 有效深浅：网页已上报用网页的，否则跟随系统。
    func effectiveDark(systemDark: Bool) -> Bool { webDark ?? systemDark }

    /// 原生底色：优先网页上报的 chrome 色（浅 #FBF8F1 / 深 #000000），
    /// 未上报时按有效深浅兜底，绝不用 systemBackground（浅色纯白与米色页分界）。
    func chromeColor(systemDark: Bool) -> Color {
        if let chromeUIColor { return Color(uiColor: chromeUIColor) }
        return effectiveDark(systemDark: systemDark)
            ? Color.black
            : Color(red: 251.0 / 255.0, green: 248.0 / 255.0, blue: 241.0 / 255.0)
    }

    func chromeUIColorOrFallback(systemDark: Bool) -> UIColor {
        if let chromeUIColor { return chromeUIColor }
        return effectiveDark(systemDark: systemDark)
            ? .black
            : UIColor(red: 251.0 / 255.0, green: 248.0 / 255.0, blue: 241.0 / 255.0, alpha: 1)
    }

    /// taiyuTheme 桥入口：{theme, dark, chrome}。同值不重复发布，避免无谓重绘。
    func handleWebTheme(dark: Bool, chromeHex: String?, mode: String?) {
        let parsed = chromeHex.flatMap { UIColor(taiyuHex: $0) }
            ?? (dark ? UIColor.black
                     : UIColor(red: 251.0 / 255.0, green: 248.0 / 255.0, blue: 241.0 / 255.0, alpha: 1))
        if webDark != dark { webDark = dark }
        if chromeUIColor != parsed { chromeUIColor = parsed }
        if let mode, webThemeMode != mode { webThemeMode = mode }
        let d = UserDefaults.standard
        d.set(dark, forKey: "taiyu.webDark")
        if let mode { d.set(mode, forKey: "taiyu.themeMode") }
        if let chromeHex, UIColor(taiyuHex: chromeHex) != nil {
            d.set(chromeHex, forKey: "taiyu.chromeHex")
        } else {
            // 无效或缺失时清除旧 hex，避免冷启动读到上一主题的残留底色
            d.removeObject(forKey: "taiyu.chromeHex")
        }
    }

    let hotUpdater = HotUpdateManager()
    let keyboard = KeyboardObserver()

    var onSelectTabFromNative: ((AppTab) -> Void)?
    /// 当前 WebContainer Coordinator 身份：旧视图 dismantle 晚于新视图绑定时，
    /// detachCallbacks 凭此校验，绝不误清新视图回调。
    var webCallbackOwner: ObjectIdentifier?

    func bootstrap() {
        NativeBridges.configureAudioSession()
        NativeBridges.registerInterruptionObserver()
        hotUpdater.applyPendingVersionAtLaunch()
        hotUpdater.armSelfTestWatchdog(timeout: 25)
        Task { await hotUpdater.checkForUpdate(manual: false) }
    }

    /// 唯一会触发原生图标弹出动画的入口：用户主动点击原生 Tab。
    /// 若此前该 Tab 点击未被网页 ack 确认，仍补发原生→网页指令，但不重播图标动画。
    func handleUserTabTap(_ tab: AppTab) {
        let isSameSelected = (tab == selectedTab)
        if !isSameSelected {
            selectedTab = tab
            tapTokens[tab, default: 0] += 1
            // 2.0.2 用户定：Tab 点击不震动（原 UIImpactFeedbackGenerator 已删）
        } else if lastAckedTab == tab {
            return // 已选中且网页已确认，连点同 Tab 直接忽略
        }
        pendingNativeTab = tab
        pendingNativeTabAt = Date()
        onSelectTabFromNative?(tab)
    }

    /// 网页完成 __taiyuSelectTab 后回传 ack：仅记录确认态，绝不改动 tapTokens。
    func handleWebTabAck(tab: String?) {
        guard let tab, let acked = AppTab(rawValue: tab) else { return }
        lastAckedTab = acked
        if pendingNativeTab == acked {
            pendingNativeTab = nil
            pendingNativeTabAt = nil
        }
        if selectedTab != acked {
            selectedTab = acked
        }
    }

    /// 网页 sync 入口：只静默更新显隐/角标/选中态，绝不触碰 tapTokens、绝不重播图标动画。
    func handleWebTabSync(tab: String?, visible: Bool, badge: Int) {
        if isTabBarVisible != visible { isTabBarVisible = visible }
        let clampedBadge = max(0, badge)
        if bookBadgeCount != clampedBadge { bookBadgeCount = clampedBadge }
        guard let tab, let incoming = AppTab(rawValue: tab) else { return }
        // 原生点击待 ack 期间，网页回发的其他 Tab 视为迟到回声不回拨；
        // 超时（默认 2s）后自动释放，避免 ack 异常丢失导致后续网页主动切 Tab 永久失效。
        if let pending = pendingNativeTab {
            if incoming != pending {
                if let at = pendingNativeTabAt, Date().timeIntervalSince(at) < pendingNativeTabTimeout {
                    return
                }
                pendingNativeTab = nil
                pendingNativeTabAt = nil
            } else {
                pendingNativeTab = nil
                pendingNativeTabAt = nil
            }
        }
        lastAckedTab = incoming
        if incoming == selectedTab { return } // 同 tab 回发直接返回
        selectedTab = incoming
    }
}

extension UIColor {
    /// 解析网页上报的 #RRGGBB（可带 #）；非法返回 nil，由调用方兜底。
    convenience init?(taiyuHex hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
        self.init(
            red: CGFloat((v >> 16) & 0xFF) / 255.0,
            green: CGFloat((v >> 8) & 0xFF) / 255.0,
            blue: CGFloat(v & 0xFF) / 255.0,
            alpha: 1
        )
    }
}
