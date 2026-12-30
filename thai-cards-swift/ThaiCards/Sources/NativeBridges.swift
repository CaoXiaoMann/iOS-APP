import AVFoundation
import UIKit

/// 补齐旧壳已有的三座原生桥：
/// - taiyuAudio: 静音键下正常播放泰语发音（AVAudioSession .playback）
/// - taiyuHaptic: 触觉反馈不丢失
/// - taiyuAudioDiag: 返回真实 AVAudioSession 诊断状态供排查
enum NativeBridges {
    static func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .spokenAudio, options: [.mixWithOthers])
            try session.setActive(true)
        } catch {
            // 诊断接口可回传当前状态，不崩溃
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
