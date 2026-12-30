import SwiftUI

/// 原生液态玻璃 Tab 栏（适配 iOS 27 Liquid Glass 与 iOS 16+，覆盖 320/360/390/393/402/420/430/440 宽度、深浅色、横竖屏、安全区与灵动岛）
/// - 选中色已按用户决定固定为系统蓝 #007AFF（深浅色一致，移除旧品牌橙开关）；
/// - 防双播铁律：图标动画只绑定 appState.tapTokens[tab]（仅用户点击递增），绝不绑 selectedTab；
/// - 兼容 iOS 27 降低透明度滑块：读取 accessibilityReduceTransparency 提供高对比实底兜底；
/// - 限制极端辅助功能字号，防止 5 Tab 胶囊文案截断或溢出。
struct NativeTabBarView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Namespace private var gliderNS
    @State private var isDragging = false
    /// 拖动过程中仅预览滑块位置，松手时一次性提交 handleUserTabTap，
    /// 避免划过中间 Tab 时触发多余 WebView JS 切换与图标连环弹跳。
    @State private var dragTab: AppTab?
    /// 拖动刚结束短暂抑制同手势引发的 Button 点击回调，防止抬手回跳到起始 Tab。
    @State private var suppressTap = false

    /// 用户已拍板：系统蓝 #007AFF
    private let accentColor = Color(red: 0.000, green: 0.478, blue: 1.000)

    var body: some View {
        GeometryReader { geo in
            let compact = geo.size.width <= 340 // 320pt 小屏紧凑排布
            let barHeight: CGFloat = compact ? 58 : 62
            let outerPad: CGFloat = compact ? 10 : 16
            let innerPad: CGFloat = compact ? 4 : 6
            let activeTab = dragTab ?? appState.selectedTab
            HStack(spacing: 0) {
                ForEach(AppTab.allCases) { tab in
                    let isSelected = (activeTab == tab)
                    let token = appState.tapTokens[tab, default: 0]
                    Button {
                        guard !isDragging && !suppressTap else { return }
                        appState.handleUserTabTap(tab)
                    } label: {
                        ZStack {
                            if isSelected {
                                Capsule(style: .continuous)
                                    .fill(colorScheme == .dark
                                          ? Color.white.opacity(reduceTransparency ? 0.24 : 0.14)
                                          : Color.white.opacity(reduceTransparency ? 1.0 : 0.90))
                                    .shadow(color: .black.opacity(colorScheme == .dark ? 0.25 : 0.08),
                                            radius: 6, y: 2)
                                    .scaleEffect(isDragging ? 1.06 : 1.0)
                                    .padding(.horizontal, compact ? 2 : 4)
                                    .padding(.vertical, 5)
                                    .matchedGeometryEffect(id: "tabGlider", in: gliderNS)
                            }
                            VStack(spacing: 2) {
                                ZStack(alignment: .topTrailing) {
                                    tabIcon(tab: tab, isSelected: isSelected, token: token, compact: compact)
                                    if tab == .book && appState.bookBadgeCount > 0 {
                                        Text(appState.bookBadgeCount > 99 ? "99+" : "\(appState.bookBadgeCount)")
                                            .font(.system(size: 11, weight: .bold))
                                            .foregroundStyle(colorScheme == .dark ? Color.black : Color.white)
                                            .padding(.horizontal, 5)
                                            .padding(.vertical, 1)
                                            .background(Capsule().fill(Color.primary))
                                            .offset(x: 10, y: -4)
                                    }
                                }
                                Text(tab.title)
                                    .font(.system(size: compact ? 11 : 12, weight: isSelected ? .semibold : .regular))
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
            .padding(.horizontal, innerPad)
            .frame(height: barHeight)
            .background {
                Capsule(style: .continuous)
                    .fill(reduceTransparency
                          ? AnyShapeStyle(Color(uiColor: .secondarySystemGroupedBackground))
                          : AnyShapeStyle(.ultraThinMaterial))
                    .overlay(
                        Capsule(style: .continuous)
                            .strokeBorder(
                                colorScheme == .dark ? Color.white.opacity(0.18) : Color.white.opacity(0.75),
                                lineWidth: 0.75
                            )
                    )
                    .overlay {
                        if !reduceTransparency {
                            Capsule(style: .continuous)
                                .fill(
                                    LinearGradient(
                                        stops: [
                                            .init(color: Color.white.opacity(colorScheme == .dark ? 0.12 : 0.26), location: 0.0),
                                            .init(color: Color.white.opacity(0.0), location: 0.55),
                                            .init(color: Color.white.opacity(colorScheme == .dark ? 0.06 : 0.12), location: 1.0),
                                        ],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                )
                        }
                    }
                    .shadow(color: .black.opacity(colorScheme == .dark ? 0.35 : 0.08), radius: 14, y: 6)
            }
            .simultaneousGesture(
                DragGesture(minimumDistance: 6, coordinateSpace: .local)
                    .onChanged { value in
                        // 手势挂在已扣除 outerPad 的内层容器上，只减去 innerPad 避免重复扣除导致坐标左偏
                        let innerWidth = max(geo.size.width - outerPad * 2 - innerPad * 2, 1)
                        let x = min(max(value.location.x - innerPad, 0), innerWidth - 1)
                        let idx = min(max(Int(x / (innerWidth / CGFloat(AppTab.allCases.count))), 0), AppTab.allCases.count - 1)
                        let tab = AppTab.allCases[idx]
                        if !isDragging {
                            withAnimation(.spring(response: 0.20, dampingFraction: 0.80)) {
                                isDragging = true
                            }
                        }
                        if dragTab != tab {
                            dragTab = tab
                        }
                    }
                    .onEnded { value in
                        // 松手坐标复算：快速滑动时 onChanged 可能未及更新 dragTab，
                        // 以松手位置为准，避免落点与预览不一致。
                        let innerWidth = max(geo.size.width - outerPad * 2 - innerPad * 2, 1)
                        let x = min(max(value.location.x - innerPad, 0), innerWidth - 1)
                        let idx = min(max(Int(x / (innerWidth / CGFloat(AppTab.allCases.count))), 0), AppTab.allCases.count - 1)
                        let target = AppTab.allCases[idx]
                        suppressTap = true
                        withAnimation(.spring(response: 0.24, dampingFraction: 0.84)) {
                            isDragging = false
                            dragTab = nil
                        }
                        if target != appState.selectedTab {
                            appState.handleUserTabTap(target)
                        }
                        DispatchQueue.main.async {
                            suppressTap = false
                        }
                    }
            )
            .padding(.horizontal, outerPad)
            .frame(maxHeight: .infinity, alignment: .bottom)
            .animation(.spring(response: 0.28, dampingFraction: 0.86), value: activeTab)
        }
        .frame(height: 62)
        .dynamicTypeSize(.small ... .xxLarge)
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
