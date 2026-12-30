import SwiftUI

/// 根视图：适配灵动岛/安全区顶底、键盘弹出隐藏原生 Tab、收起归位不残留错位。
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
