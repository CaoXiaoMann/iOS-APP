import SwiftUI

/// 根视图：
/// - 顶/左右严格遵循安全区（适配灵动岛 top 62–68pt、横屏 left/right 62pt）；
/// - 网页底边延伸到底部安全区下方避免黑边，原生 UITabBar 由系统自身管理胶囊/经典栏
///   与底部安全区留白（移除手加 .padding(.bottom, 6)，避免 iOS 26+ 浮动胶囊被顶偏、
///   iOS 16–25 经典栏底部漏缝）；
/// - 键盘弹出隐藏原生 Tab、收起归位不残留错位；
/// - 2.0.2 顶部颜色修复：原生底色跟随网页主题（taiyuTheme 桥上报的 chrome 色，
///   浅 #FBF8F1 / 深 #000000），不再用 systemBackground（浅色纯白与米色页分界、
///   站内强制深色而系统浅色时顶部白带）。preferredColorScheme 同步网页深浅，
///   状态栏文字、Tab 材质、键盘外观随之与页面一致；网页未上报前跟随系统。
struct AppRootView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemColorScheme

    var body: some View {
        let systemDark = systemColorScheme == .dark
        return ZStack(alignment: .bottom) {
            WebContainerView()
                .ignoresSafeArea(.container, edges: [.bottom])

            if appState.isTabBarVisible && !appState.keyboard.isVisible {
                NativeTabBarView()
                    .transition(.opacity)
            }
        }
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .background(appState.chromeColor(systemDark: systemDark).ignoresSafeArea())
        .preferredColorScheme(appState.preferredScheme)
    }
}
