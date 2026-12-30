import Combine
import UIKit

/// 原生键盘状态监听（替代易锁死的 visualViewport 猜测）：
/// 使用当前活跃 UIWindow 坐标计算键盘高度（修复横屏/分屏下 UIScreen.bounds 不准问题），
/// 并在 willEnterForeground / didBecomeActive 复核第一响应者，确保截图预览返回不残留错位。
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
            .sink { [weak self] _ in self?.reconcileWithCurrentResponder() }
            .store(in: &cancellables)
    }

    private var activeWindow: UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow }
    }

    private func keyboardHeight(from note: Notification) -> CGFloat? {
        guard let screenRect = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else {
            return nil
        }
        guard let window = activeWindow else {
            return max(0, UIScreen.main.bounds.height - screenRect.minY)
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
