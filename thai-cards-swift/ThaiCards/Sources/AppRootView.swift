import SwiftUI

/// 根视图：
/// - 顶/左右严格遵循安全区（适配 iPhone 17/18/Air 灵动岛 top 62–68pt、横屏 left/right 62pt）；
/// - 网页底边延伸到底部安全区下方避免黑边，原生 Tab 栏留在底部 Home Indicator（34pt）之上；
/// - 键盘弹出隐藏原生 Tab、收起归位不残留错位。
struct AppRootView: View {
    @EnvironmentObject private var appState: AppState

    var body: some View {
        ZStack(alignment: .bottom) {
            WebContainerView()
                .ignoresSafeArea(.container, edges: [.bottom])

            if appState.isTabBarVisible && !appState.keyboard.isVisible {
                NativeTabBarView()
                    .padding(.bottom, 6)
                    .transition(.opacity)
            }
        }
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .background(Color(uiColor: .systemBackground).ignoresSafeArea())
    }
}
