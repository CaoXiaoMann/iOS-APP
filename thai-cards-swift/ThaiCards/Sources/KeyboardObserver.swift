import Combine
import UIKit

/// 原生键盘状态监听（适配 iOS 27 自由缩放，已彻底移除 UIScreen.main 引用）：
/// 使用当前活跃 UIWindow 坐标计算键盘重叠高度；
/// 在 willEnterForeground / didBecomeActive（含 120ms 延迟复核）及设备旋转时复核第一响应者，
/// 确保截图预览返回与横竖屏切换后 Tab 栏不残留错位。
@MainActor
final class KeyboardObserver: ObservableObject {
    @Published private(set) var isVisible: Bool = false
    @Published private(set) var height: CGFloat = 0

    var onChange: ((Bool, CGFloat) -> Void)?
    private var cancellables = Set<AnyCancellable>()

    init() {
        let nc = NotificationCenter.default
        nc.publisher(for: UIResponder.keyboardWillShowNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] note in self?.update(from: note, showing: true) }
            .store(in: &cancellables)

        nc.publisher(for: UIResponder.keyboardWillChangeFrameNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] note in self?.updateFrameOnly(from: note) }
            .store(in: &cancellables)

        nc.publisher(for: UIResponder.keyboardWillHideNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in self?.apply(visible: false, height: 0) }
            .store(in: &cancellables)

        nc.publisher(for: UIResponder.keyboardDidHideNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in self?.apply(visible: false, height: 0) }
            .store(in: &cancellables)

        nc.publisher(for: UIApplication.willEnterForegroundNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in self?.reconcileWithCurrentResponder() }
            .store(in: &cancellables)

        nc.publisher(for: UIApplication.didBecomeActiveNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in
                self?.reconcileWithCurrentResponder()
                // 截图标注/预览关闭后键盘收起可能稍晚一帧，补做 120ms 复核
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { [weak self] in
                    self?.reconcileWithCurrentResponder()
                }
                // 截图预览/标注返回较慢时再补一档复核，Tab 不残留隐藏
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
                    self?.reconcileWithCurrentResponder()
                }
            }
            .store(in: &cancellables)

        nc.publisher(for: UIDevice.orientationDidChangeNotification)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) { [weak self] in
                    self?.reconcileWithCurrentResponder()
                }
            }
            .store(in: &cancellables)
    }

    private var activeWindow: UIWindow? {
        var fallback: UIWindow? = nil
        for scene in UIApplication.shared.connectedScenes {
            guard let windowScene: UIWindowScene = scene as? UIWindowScene else { continue }
            let isForeground: Bool = windowScene.activationState == .foregroundActive
                || windowScene.activationState == .foregroundInactive
            for window: UIWindow in windowScene.windows {
                if fallback == nil { fallback = window }
                if isForeground && window.isKeyWindow { return window }
            }
        }
        return fallback
    }

    private func keyboardHeight(from note: Notification) -> CGFloat? {
        guard let screenRect = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect,
              let window = activeWindow else {
            return nil
        }
        let converted = window.convert(screenRect, from: nil)
        let overlap = max(0, window.bounds.maxY - converted.minY)
        return overlap
    }

    private func update(from note: Notification, showing: Bool) {
        let h = keyboardHeight(from: note) ?? (showing ? height : 0)
        apply(visible: showing && h > 40, height: h)
    }

    private func updateFrameOnly(from note: Notification) {
        guard let h = keyboardHeight(from: note) else { return }
        apply(visible: h > 40, height: h)
    }

    private func reconcileWithCurrentResponder() {
        let hasFirstResponder = activeWindow?.findFirstResponder() != nil
        if !hasFirstResponder && isVisible {
            apply(visible: false, height: 0)
        }
    }

    private func apply(visible: Bool, height: CGFloat) {
        if self.isVisible == visible && abs(self.height - height) < 1 { return }
        self.isVisible = visible
        self.height = height
        onChange?(visible, height)
    }
}

private extension UIView {
    func findFirstResponder() -> UIView? {
        if isFirstResponder { return self }
        for sub in subviews {
            if let found = sub.findFirstResponder() { return found }
        }
        return nil
    }
}
