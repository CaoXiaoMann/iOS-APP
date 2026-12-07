import Foundation
import AVFoundation
import Combine

final class AudioManager: NSObject, ObservableObject, AVAudioPlayerDelegate {
    @Published var isPlaying = false
    @Published var isRecording = false
    @Published var hasRecording = false
    @Published var isBrainwashLoop = false

    private var player: AVAudioPlayer?
    private var recorder: AVAudioRecorder?
    private let synthesizer = AVSpeechSynthesizer()
    private var loopWorkItem: DispatchWorkItem?
    private var lastText = ""
    private var lastFile = ""
    private var lastSlow = false

    private var recordingURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("shadow_recording.m4a")
    }

    func play(audioFile: String, fallbackThaiText: String, slow: Bool) {
        stopLoopOnly()
        lastText = fallbackThaiText
        lastFile = audioFile
        lastSlow = slow
        playOnce(audioFile: audioFile, fallbackThaiText: fallbackThaiText, slow: slow)
    }

    func toggleBrainwash(audioFile: String, fallbackThaiText: String, slow: Bool) {
        if isBrainwashLoop {
            stopAll()
        } else {
            isBrainwashLoop = true
            lastText = fallbackThaiText
            lastFile = audioFile
            lastSlow = slow
            playOnce(audioFile: audioFile, fallbackThaiText: fallbackThaiText, slow: slow)
        }
    }

    func stopAll() {
        isBrainwashLoop = false
        stopLoopOnly()
        player?.stop()
        synthesizer.stopSpeaking(at: .immediate)
        isPlaying = false
    }

    private func stopLoopOnly() {
        loopWorkItem?.cancel()
        loopWorkItem = nil
    }

    private func playOnce(audioFile: String, fallbackThaiText: String, slow: Bool) {
        configureSession(record: false)
        player?.stop()
        synthesizer.stopSpeaking(at: .immediate)

        if !audioFile.isEmpty,
           let url = Bundle.main.url(forResource: audioFile, withExtension: "mp3") {
            do {
                let p = try AVAudioPlayer(contentsOf: url)
                p.enableRate = true
                p.rate = slow ? 0.72 : 1.0
                p.delegate = self
                p.play()
                player = p
                isPlaying = true
                return
            } catch {}
        }

        // Fallback to iOS system Thai TTS for custom words or non-bundled tokens
        let utter = AVSpeechUtterance(string: fallbackThaiText)
        utter.voice = AVSpeechSynthesisVoice(language: "th-TH")
        utter.rate = slow ? 0.36 : 0.48
        isPlaying = true
        synthesizer.speak(utter)
        if isBrainwashLoop {
            scheduleNextLoop(after: slow ? 2.6 : 1.8)
        } else {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                if self?.synthesizer.isSpeaking == false {
                    self?.isPlaying = false
                }
            }
        }
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        isPlaying = false
        if isBrainwashLoop {
            scheduleNextLoop(after: 0.7)
        }
    }

    private func scheduleNextLoop(after delay: TimeInterval) {
        stopLoopOnly()
        let item = DispatchWorkItem { [weak self] in
            guard let self, self.isBrainwashLoop else { return }
            self.playOnce(audioFile: self.lastFile, fallbackThaiText: self.lastText, slow: self.lastSlow)
        }
        loopWorkItem = item
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: item)
    }

    func toggleRecording() {
        if isRecording {
            recorder?.stop()
            recorder = nil
            isRecording = false
            hasRecording = FileManager.default.fileExists(atPath: recordingURL.path)
            if hasRecording {
                playShadowRecording()
            }
        } else {
            stopAll()
            AVAudioSession.sharedInstance().requestRecordPermission { [weak self] granted in
                DispatchQueue.main.async {
                    guard let self, granted else { return }
                    self.startRecording()
                }
            }
        }
    }

    private func startRecording() {
        configureSession(record: true)
        let settings: [String: Any] = [
            AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
            AVSampleRateKey: 44100,
            AVNumberOfChannelsKey: 1,
            AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue
        ]
        do {
            let rec = try AVAudioRecorder(url: recordingURL, settings: settings)
            rec.record()
            recorder = rec
            isRecording = true
        } catch {
            isRecording = false
        }
    }

    func playShadowRecording() {
        configureSession(record: false)
        do {
            let p = try AVAudioPlayer(contentsOf: recordingURL)
            p.play()
            player = p
        } catch {}
    }

    private func configureSession(record: Bool) {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(record ? .playAndRecord : .playback, mode: .default, options: [.defaultToSpeaker])
        try? session.setActive(true)
    }
}
