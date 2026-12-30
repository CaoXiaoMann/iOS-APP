import SwiftUI
import UIKit

/// 系统原生 Tab 栏（用户定：不手绘，直接调用原生接口）。
///
/// 实现：裸 `UITabBar`（UIViewRepresentable）悬浮在单一 WKWebView 之上，
/// 不用 SwiftUI TabView——TabView 会为每个 Tab 建一份内容视图，
/// 本 App 只有一个 WebView、切 Tab 靠 JS，切成 5 份会拆散学习状态与内存。
/// 裸 UITabBar 只借系统的栏：玻璃材质、拖动滑动选中、图标动画、角标、
/// 无障碍、降低透明度全部由系统渲染与处理，本文件不画任何胶囊/滑块/手势。
///
/// 重要真机验证提醒：
/// Apple Developer Forums 已有 iOS 26 反馈：裸 UITabBar（未挂载在 UITabBarController）
/// 在内容滚过底部时可能无法触发动态 Liquid Glass 滚动模糊；
/// 若真机出现滚动无折射/无模糊，最小单 WebView 兜底是改用 UITabBarController 托管底部栏
/// 并通过 UITabBarControllerDelegate 拦截切换、始终复用同一份 WKWebView 实例（不拆 5 份）。
///
/// 前提（2.0.4 慢与无玻璃的根因）：必须用 Xcode 26+ / iOS 26+ SDK 编译，
/// 系统才给 Liquid Glass 与原生拖动；旧 Xcode 16 编译在新系统上走兼容外观。
/// 构建已切 macos-26 runner 并断言 SDK 版本与无 UIDesignRequiresCompatibility（见 workflow）。
///
/// 防双播与防拖过中间 Tab 连环回调：
/// - 只有用户点/拖原生栏走 delegate → handleUserTabTap；
/// - 网页 sync 回拨只改 selectedItem，程序赋值不触发 delegate，不重播动画；
/// - Coordinator 对 120ms 内连续切换的 didSelect 做 80ms 尾随合并，普通单击 0ms 零延迟，
///   拖动划过中间 Tab 时不向 WKWebView 连环轰炸 3~4 次 JS 切换。
/// 选中色：系统蓝 tint（用户定 #007AFF），其余外观一律系统默认，
/// 不设 standardAppearance 自定义色——自定义背景会关掉玻璃。
struct NativeTabBarView: UIViewRepresentable {
    @EnvironmentObject private var appState: AppState

    func makeCoordinator() -> Coordinator {
        Coordinator(appState: appState)
    }

    func makeUIView(context: Context) -> UITabBar {
        let bar = UITabBar()
        bar.delegate = context.coordinator
        bar.tintColor = UIColor(red: 0.000, green: 0.478, blue: 1.000, alpha: 1) // #007AFF
        bar.unselectedItemTintColor = nil // 系统默认
        bar.setContentHuggingPriority(.required, for: .vertical)
        bar.setContentCompressionResistancePriority(.required, for: .vertical)
        // 不设 standardAppearance/scrollEdgeAppearance 自定义：
        // 默认外观在 iOS 26+ 即 Liquid Glass，iOS 16–25 为系统经典栏。
        bar.items = AppTab.allCases.enumerated().map { idx, tab in
            let item = UITabBarItem(
                title: tab.title,
                image: UIImage(systemName: tab.systemImage),
                selectedImage: UIImage(systemName: tab.selectedSystemImage)
            )
            item.tag = idx
            return item
        }
        syncSelection(on: bar, to: appState.selectedTab)
        applyBadge(to: bar)
        return bar
    }

    func updateUIView(_ bar: UITabBar, context: Context) {
        context.coordinator.appState = appState
        syncSelection(on: bar, to: appState.selectedTab)
        applyBadge(to: bar)
    }

    /// 系统栏固有高度（含玻璃胶囊留白由系统决定），不手定 58/62。
    /// 守卫 proposal.width 无效或 intrinsicContentSize.width == -1 (noIntrinsicMetric) 的首帧/旋转场景。
    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UITabBar, context: Context) -> CGSize? {
        let fallbackWidth: CGFloat = {
            if uiView.bounds.width.isFinite, uiView.bounds.width > 0 { return uiView.bounds.width }
            if let screenWidth = uiView.window?.windowScene?.screen.bounds.width,
               screenWidth.isFinite, screenWidth > 0 { return screenWidth }
            return 390
        }()
        let width: CGFloat
        if let proposed = proposal.width, proposed.isFinite, proposed > 0 {
            width = proposed
        } else {
            width = fallbackWidth
        }
        let fit = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        let height = (fit.height.isFinite && fit.height > 0) ? max(fit.height, 49) : 49
        return CGSize(width: width, height: height)
    }

    private func syncSelection(on bar: UITabBar, to tab: AppTab) {
        guard let items = bar.items,
              let idx = AppTab.allCases.firstIndex(of: tab),
              items.indices.contains(idx) else { return }
        let target = items[idx]
        if bar.selectedItem !== target {
            bar.selectedItem = target // 程序赋值不走 delegate，不回发 JS、不重播
        }
    }

    private func applyBadge(to bar: UITabBar) {
        guard let items = bar.items,
              let bookIndex = AppTab.allCases.firstIndex(of: .book),
              items.indices.contains(bookIndex) else { return }
        let count = appState.bookBadgeCount
        let value = count > 0 ? (count > 99 ? "99+" : "\(count)") : nil
        if items[bookIndex].badgeValue != value {
            // 系统默认角标（红底白字，深浅色均有高对比度，不覆写 badgeColor 以免破玻璃对比）
            items[bookIndex].badgeValue = value
        }
    }

    final class Coordinator: NSObject, UITabBarDelegate {
        var appState: AppState
        private var lastSelectAt: Date = .distantPast
        private var pendingDispatch: DispatchWorkItem?
        private let burstWindow: TimeInterval = 0.12
        private let coalesceDelay: TimeInterval = 0.08

        init(appState: AppState) {
            self.appState = appState
        }

        deinit {
            pendingDispatch?.cancel()
        }

        /// 用户点选/拖动落点：系统已即时移动玻璃滑块，这里只发 JS 切页。
        /// - 单击（距上次超过 120ms）：0ms 立即调用 handleUserTabTap；
        /// - 拖动滑过中间 Tab（120ms 内连发）：取消前一个中间项，80ms 尾随合并仅发送最终落点。
        func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
            guard AppTab.allCases.indices.contains(item.tag) else { return }
            let target = AppTab.allCases[item.tag]
            let now = Date()
            let elapsed = now.timeIntervalSince(lastSelectAt)
            lastSelectAt = now

            pendingDispatch?.cancel()
            pendingDispatch = nil

            if elapsed >= burstWindow {
                appState.handleUserTabTap(target)
            } else {
                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    self.pendingDispatch = nil
                    self.appState.handleUserTabTap(target)
                }
                pendingDispatch = work
                DispatchQueue.main.asyncAfter(deadline: .now() + coalesceDelay, execute: work)
            }
        }
    }
}

extension AppTab {
    /// 选中态填充图标（系统 Tab 惯例），未选中用描边版 systemImage。
    var selectedSystemImage: String {
        switch self {
        case .learn: return "book.fill"
        case .search: return "magnifyingglass"
        case .typing: return "pencil.line"
        case .book: return "bookmark.fill"
        case .settings: return "gearshape.fill"
        }
    }
}
