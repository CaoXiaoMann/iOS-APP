import AVFoundation
import UIKit

/// 原生三桥：
/// - taiyuAudio: 静音键下正常播放泰语发音（AVAudioSession .playback）
/// - taiyuHaptic: 仅练字键盘（source=typing）触觉反馈；Tab 点击不震动（2.0.2 用户定）
/// - taiyuAudioDiag: 返回真实 AVAudioSession 诊断状态供排查
/// - 新增中断恢复监听，来电/系统打断结束后自动重新激活音频会话。
enum NativeBridges {
    private static var interruptionToken: NSObjectProtocol?

    static func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .spokenAudio, options: [.mixWithOthers])
            try session.setActive(true)
        } catch {
            NSLog("[ThaiCards] AVAudioSession configure failed: %@", error.localizedDescription)
        }
    }

    static func registerInterruptionObserver() {
        guard interruptionToken == nil else { return }
        interruptionToken = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { note in
            guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: raw),
                  type == .ended else { return }
            configureAudioSession()
        }
    }

    static func handleAudio(_ body: [String: Any]) {
        let action = (body["action"] as? String) ?? "activate"
        if action == "activate" || action == "session" || action == "play" {
            configureAudioSession()
        }
    }

    @MainActor
    static func handleHaptic(_ body: [String: Any]) {
        // Tab 不震动：无 source 的消息（含旧网页 Tab 栏字符串 "light" 被 Coordinator
        // 转成的空字典）一律忽略；只有练字键盘显式带 source=typing 才震。
        guard (body["source"] as? String) == "typing" else { return }
        let kind = (body["type"] as? String) ?? (body["style"] as? String) ?? "light"
        switch kind {
        case "selection":
            let g = UISelectionFeedbackGenerator(); g.prepare(); g.selectionChanged()
        case "success":
            let g = UINotificationFeedbackGenerator(); g.prepare(); g.notificationOccurred(.success)
        case "warning":
            let g = UINotificationFeedbackGenerator(); g.prepare(); g.notificationOccurred(.warning)
        case "error":
            let g = UINotificationFeedbackGenerator(); g.prepare(); g.notificationOccurred(.error)
        case "medium":
            let g = UIImpactFeedbackGenerator(style: .medium); g.prepare(); g.impactOccurred()
        case "heavy":
            let g = UIImpactFeedbackGenerator(style: .heavy); g.prepare(); g.impactOccurred()
        default:
            let g = UIImpactFeedbackGenerator(style: .light); g.prepare(); g.impactOccurred()
        }
    }

    static func audioDiagnostics() -> [String: Any] {
        let s = AVAudioSession.sharedInstance()
        let routes = s.currentRoute.outputs.map { "\($0.portType.rawValue):\($0.portName)" }
        return [
            "category": s.category.rawValue,
            "mode": s.mode.rawValue,
            "otherAudioPlaying": s.isOtherAudioPlaying,
            "outputVolume": s.outputVolume,
            "outputs": routes,
        ]
    }
}
