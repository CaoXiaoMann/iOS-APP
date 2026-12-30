import SwiftUI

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
    /// 网页回发 sync、横竖屏、深浅色、键盘弹收均绝不改动 tapTokens。
    @Published private(set) var tapTokens: [AppTab: Int] = [:]

    let hotUpdater = HotUpdateManager()
    let keyboard = KeyboardObserver()

    var onSelectTabFromNative: ((AppTab) -> Void)?

    func bootstrap() {
        NativeBridges.configureAudioSession()
        hotUpdater.applyPendingVersionAtLaunch()
        hotUpdater.armSelfTestWatchdog(timeout: 25)
        Task { await hotUpdater.checkForUpdate(manual: false) }
    }

    /// 唯一会触发原生图标弹出动画的入口：用户主动点击原生 Tab。
    func handleUserTabTap(_ tab: AppTab) {
        guard tab != selectedTab else { return } // 连点同 Tab 不重播
        selectedTab = tab
        tapTokens[tab, default: 0] += 1
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        onSelectTabFromNative?(tab)
    }

    /// 网页 sync 入口：只静默更新显隐/角标/选中态，绝不触碰 tapTokens、绝不重播图标动画。
    func handleWebTabSync(tab: String?, visible: Bool, badge: Int) {
        if isTabBarVisible != visible { isTabBarVisible = visible }
        let clampedBadge = max(0, badge)
        if bookBadgeCount != clampedBadge { bookBadgeCount = clampedBadge }
        guard let tab, let incoming = AppTab(rawValue: tab) else { return }
        if incoming == selectedTab { return } // 同 tab 回发直接返回
        selectedTab = incoming
    }
}
