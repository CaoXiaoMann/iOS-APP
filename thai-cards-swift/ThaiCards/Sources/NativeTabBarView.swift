import SwiftUI

/// 原生液态玻璃 Tab 栏（兼容 iOS 16.0+、320/360/390/393/430 五档宽度、深浅色、横竖屏、安全区与灵动岛）
/// 防双播铁律：
///   - 图标动画只绑定 appState.tapTokens[tab]（仅用户点击递增），绝不绑 selectedTab；
///   - 外部 sync 切换 selectedTab 时无动画、不弹跳；
///   - 滑块胶囊使用单一 matchedGeometryEffect 过渡，不叠加多层关键帧动画。
struct NativeTabBarView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var colorScheme
    @Namespace private var gliderNS

    /// 用户看图批准前预置品牌橙 #F97316（改为 false 可一键回退系统蓝 #007AFF）
    static let useBrandOrange = true
    private var accentColor: Color {
        Self.useBrandOrange
            ? Color(red: 0.976, green: 0.451, blue: 0.086) // #F97316
            : Color(red: 0.000, green: 0.478, blue: 1.000) // #007AFF
    }

    var body: some View {
        GeometryReader { geo in
            let compact = geo.size.width <= 340 // 320pt 小屏紧凑排布
            HStack(spacing: 0) {
                ForEach(AppTab.allCases) { tab in
                    let isSelected = (appState.selectedTab == tab)
                    let token = appState.tapTokens[tab, default: 0]
                    Button {
                        appState.handleUserTabTap(tab)
                    } label: {
                        ZStack {
                            if isSelected {
                                Capsule(style: .continuous)
                                    .fill(colorScheme == .dark
                                          ? Color.white.opacity(0.14)
                                          : Color.white.opacity(0.88))
                                    .shadow(color: .black.opacity(colorScheme == .dark ? 0.25 : 0.08),
                                            radius: 6, y: 2)
                                    .matchedGeometryEffect(id: "tabGlider", in: gliderNS)
                                    .padding(.horizontal, compact ? 2 : 4)
                                    .padding(.vertical, 5)
                            }
                            VStack(spacing: 2) {
                                ZStack(alignment: .topTrailing) {
                                    tabIcon(tab: tab, isSelected: isSelected, token: token, compact: compact)
                                    if tab == .book && appState.bookBadgeCount > 0 {
                                        Text(appState.bookBadgeCount > 99 ? "99+" : "\(appState.bookBadgeCount)")
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundStyle(.white)
                                            .padding(.horizontal, 5)
                                            .padding(.vertical, 1)
                                            .background(Capsule().fill(Color.primary))
                                            .offset(x: 10, y: -4)
                                    }
                                }
                                Text(tab.title)
                                    .font(.system(size: compact ? 10 : 11, weight: isSelected ? .semibold : .regular))
                                    .foregroundStyle(isSelected ? accentColor : .primary.opacity(0.72))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.85)
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(tab.title)
                    .accessibilityAddTraits(isSelected ? .isSelected : [])
                }
            }
            .padding(.horizontal, compact ? 4 : 6)
            .frame(height: compact ? 58 : 62)
            .background {
                Capsule(style: .continuous)
                    .fill(.ultraThinMaterial)
                    .overlay(
                        Capsule(style: .continuous)
                            .strokeBorder(
                                colorScheme == .dark ? Color.white.opacity(0.18) : Color.white.opacity(0.75),
                                lineWidth: 0.75
                            )
                    )
                    .shadow(color: .black.opacity(colorScheme == .dark ? 0.35 : 0.08), radius: 14, y: 6)
            }
            .padding(.horizontal, compact ? 10 : 16)
            .animation(.spring(response: 0.28, dampingFraction: 0.86), value: appState.selectedTab)
        }
        .frame(height: 62)
    }

    @ViewBuilder
    private func tabIcon(tab: AppTab, isSelected: Bool, token: Int, compact: Bool) -> some View {
        let img = Image(systemName: tab.systemImage)
            .font(.system(size: compact ? 18 : 20, weight: .medium))
            .foregroundStyle(isSelected ? accentColor : .primary.opacity(0.72))
            .frame(width: 28, height: 24)
        if #available(iOS 17.0, *) {
            img.symbolEffect(.bounce.up.byLayer, value: token)
        } else {
            TabBounceIconIOS16(token: token) { img }
        }
    }
}

/// iOS 16 降级单次轻弹动画：仅在 token（用户点击）递增时弹一次，不绑 selectedTab
private struct TabBounceIconIOS16<Content: View>: View {
    let token: Int
    @ViewBuilder let content: () -> Content
    @State private var scale: CGFloat = 1.0

    var body: some View {
        content()
            .scaleEffect(scale)
            .onChange(of: token) { _ in
                withAnimation(.easeOut(duration: 0.11)) { scale = 1.15 }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.11) {
                    withAnimation(.spring(response: 0.24, dampingFraction: 0.72)) { scale = 1.0 }
                }
            }
    }
}
