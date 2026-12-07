import SwiftUI

struct ContentView: View {
    @EnvironmentObject var store: CourseStore
    @EnvironmentObject var audio: AudioManager

    @State private var currentIndex = 0
    @State private var showMeaning = false
    @State private var selectedToken: WordToken?
    @State private var showWordListSheet = false
    @State private var showSettingsSheet = false
    @State private var toastText: String?

    private var currentWord: VocabWord? {
        guard !store.course.words.isEmpty else { return nil }
        let safeIdx = min(max(currentIndex, 0), store.course.words.count - 1)
        return store.course.words[safeIdx]
    }

    var body: some View {
        ZStack {
            Color(red: 0.965, green: 0.969, blue: 0.957).ignoresSafeArea()

            VStack(spacing: 0) {
                topBar
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                    .padding(.bottom, 10)

                if let word = currentWord {
                    ScrollView(showsIndicators: false) {
                        VStack(alignment: .leading, spacing: 16) {
                            heroCard(word: word)
                            wordAudioControls(word: word)
                            meaningRevealCard(word: word)
                            if let token = selectedToken {
                                selectedTokenBanner(token: token)
                            }
                            examplesSection(word: word)
                        }
                        .padding(.horizontal, 16)
                        .padding(.bottom, 100)
                    }
                } else {
                    Spacer()
                    Text("暂无词库，请在右上角设置中导入或同步课程")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                    Spacer()
                }
            }

            VStack {
                Spacer()
                bottomDock
            }

            if let toastText {
                VStack {
                    Spacer()
                    Text(toastText)
                        .font(.caption.weight(.medium))
                        .foregroundColor(.white)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 9)
                        .background(Color.black.opacity(0.82))
                        .clipShape(Capsule())
                        .padding(.bottom, 96)
                }
                .transition(.opacity)
            }
        }
        .sheet(isPresented: $showWordListSheet) {
            WordListAndPlanSheet(currentIndex: $currentIndex)
        }
        .sheet(isPresented: $showSettingsSheet) {
            SettingsSheet { msg in
                showToast(msg)
            }
        }
    }

    // MARK: - Top Bar
    private var topBar: some View {
        HStack(spacing: 12) {
            Button {
                audio.stopAll()
                currentIndex = 0
                showMeaning = false
                selectedToken = nil
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.primary)
                    .frame(width: 38, height: 38)
                    .background(Color.white)
                    .clipShape(Circle())
                    .shadow(color: .black.opacity(0.05), radius: 4, y: 2)
            }

            VStack(spacing: 4) {
                GeometryReader { geo in
                    let total = max(store.course.words.count, 1)
                    let ratio = CGFloat(currentIndex + 1) / CGFloat(total)
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.black.opacity(0.08))
                        Capsule()
                            .fill(Color.black.opacity(0.8))
                            .frame(width: max(12, geo.size.width * ratio))
                    }
                }
                .frame(height: 6)

                HStack(spacing: 4) {
                    Text("\(store.course.dayTitle) · 第 \(min(currentIndex + 1, max(store.course.words.count, 1))) / \(store.course.words.count) 项")
                        .font(.caption2.weight(.medium))
                        .foregroundColor(.secondary)
                    if let w = currentWord, store.masteredWordIDs.contains(w.id) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.caption2)
                            .foregroundColor(Color(red: 0.08, green: 0.56, blue: 0.34))
                    }
                }
            }

            Button {
                showSettingsSheet = true
            } label: {
                Image(systemName: "gearshape")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.primary)
                    .frame(width: 38, height: 38)
                    .background(Color.white)
                    .clipShape(Circle())
                    .shadow(color: .black.opacity(0.05), radius: 4, y: 2)
            }
        }
    }

    // MARK: - Olive Hero Card
    private func heroCard(word: VocabWord) -> some View {
        let isWeak = store.weakWordIDs.contains(word.id)
        return ZStack(alignment: .topTrailing) {
            VStack(alignment: .leading, spacing: 10) {
                Text(word.thai)
                    .font(.system(size: 46, weight: .bold))
                    .foregroundColor(Color(red: 0.16, green: 0.22, blue: 0.05))
                HStack(spacing: 8) {
                    Text("[\(word.phonetic)]")
                        .font(.subheadline.weight(.medium))
                        .foregroundColor(Color(red: 0.25, green: 0.32, blue: 0.12))
                    if !word.phonicsTag.isEmpty {
                        Text(word.phonicsTag)
                            .font(.caption2.weight(.semibold))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(Color.white.opacity(0.65))
                            .foregroundColor(Color(red: 0.22, green: 0.28, blue: 0.08))
                            .clipShape(Capsule())
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(22)

            Button {
                store.toggleWeak(word.id)
                showToast(store.weakWordIDs.contains(word.id) ? "已标为卡壳词" : "已取消卡壳标记")
            } label: {
                Image(systemName: isWeak ? "star.fill" : "star")
                    .font(.system(size: 20))
                    .foregroundColor(isWeak ? .orange : Color(red: 0.35, green: 0.4, blue: 0.2))
                    .padding(18)
            }
        }
        .background(Color(red: 0.894, green: 0.922, blue: 0.796))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    // MARK: - Word Audio Buttons
    private func wordAudioControls(word: VocabWord) -> some View {
        HStack(spacing: 10) {
            Button {
                audio.play(audioFile: word.audioFile, fallbackThaiText: word.thai, slow: false)
            } label: {
                Label("发音", systemImage: "speaker.wave.2.fill")
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(.primary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(Color.white)
                    .clipShape(Capsule())
                    .shadow(color: .black.opacity(0.04), radius: 3, y: 1)
            }

            Button {
                audio.play(audioFile: word.audioFile, fallbackThaiText: word.thai, slow: true)
            } label: {
                Label("慢速", systemImage: "hourglass")
                    .font(.subheadline.weight(.medium))
                    .foregroundColor(.primary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(Color.white)
                    .clipShape(Capsule())
                    .shadow(color: .black.opacity(0.04), radius: 3, y: 1)
            }

            Spacer()
        }
    }

    // MARK: - Reveal Meaning Card
    private func meaningRevealCard(word: VocabWord) -> some View {
        Button {
            withAnimation(.easeInOut(duration: 0.18)) {
                showMeaning.toggle()
            }
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 8) {
                    Image(systemName: showMeaning ? "eye.slash" : "eye")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                    Text(showMeaning ? "收起释义" : "点击查看释义")
                        .font(.subheadline.weight(.semibold))
                        .foregroundColor(.primary)
                    Spacer()
                }

                if showMeaning {
                    ForEach(Array(word.senses.enumerated()), id: \.element.id) { idx, sense in
                        HStack(alignment: .top, spacing: 6) {
                            if word.senses.count > 1 {
                                Text("义项 \(idx + 1)")
                                    .font(.caption2.weight(.bold))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color.black.opacity(0.06))
                                    .clipShape(Capsule())
                            }
                            Text(sense.meaning)
                                .font(.body.weight(.medium))
                                .foregroundColor(.primary)
                        }
                    }
                    if !word.feynmanTip.isEmpty {
                        Text("费曼记忆：\(word.feynmanTip)")
                            .font(.caption)
                            .foregroundColor(.secondary)
                            .padding(.top, 2)
                    }
                } else {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color.white.opacity(0.9))
                        .frame(height: 12)
                        .frame(maxWidth: 220)
                }
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(red: 0.925, green: 0.933, blue: 0.914))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    // MARK: - Tapped Token Info Banner
    private func selectedTokenBanner(token: WordToken) -> some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(token.thai)
                        .font(.headline.weight(.bold))
                    Text("[\(token.phonetic)]")
                        .font(.caption.weight(.medium))
                        .foregroundColor(Color(red: 0.08, green: 0.56, blue: 0.34))
                }
                Text(token.meaning)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            Spacer()
            Button {
                selectedToken = nil
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .foregroundColor(.secondary)
            }
        }
        .padding(12)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .stroke(Color(red: 0.08, green: 0.56, blue: 0.34).opacity(0.3), lineWidth: 1)
        )
    }

    // MARK: - Token-by-Token Examples
    private func examplesSection(word: VocabWord) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("例句（点击句中任意单词可单独发音）")
                .font(.caption.weight(.medium))
                .foregroundColor(.secondary)

            ForEach(Array(word.senses.enumerated()), id: \.element.id) { idx, sense in
                VStack(alignment: .leading, spacing: 14) {
                    if word.senses.count > 1 {
                        Text("义项 \(idx + 1)")
                            .font(.caption2.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .background(Color.black.opacity(0.06))
                            .clipShape(Capsule())
                    }

                    ForEach(sense.examples) { ex in
                        VStack(alignment: .leading, spacing: 10) {
                            FlowLayout(horizontalSpacing: 12, verticalSpacing: 10) {
                                ForEach(ex.tokens) { token in
                                    Button {
                                        selectedToken = token
                                        audio.play(audioFile: token.audioFile, fallbackThaiText: token.thai, slow: false)
                                    } label: {
                                        VStack(spacing: 2) {
                                            Text(token.thai)
                                                .font(.title3.weight(.semibold))
                                                .underline(token.isTarget, color: .primary)
                                                .foregroundColor(selectedToken?.id == token.id ? Color(red: 0.08, green: 0.56, blue: 0.34) : .primary)
                                            Text(token.phonetic)
                                                .font(.caption2)
                                                .foregroundColor(.secondary)
                                        }
                                        .padding(.horizontal, 4)
                                        .padding(.vertical, 2)
                                        .background(selectedToken?.id == token.id ? Color(red: 0.08, green: 0.56, blue: 0.34).opacity(0.1) : Color.clear)
                                        .clipShape(RoundedRectangle(cornerRadius: 6))
                                    }
                                    .buttonStyle(.plain)
                                }
                            }

                            HStack(spacing: 8) {
                                Text(ex.chinese)
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                                Spacer()
                                Button {
                                    let full = ex.tokens.map { $0.thai }.joined(separator: " ")
                                    audio.play(audioFile: ex.audioFile, fallbackThaiText: full, slow: false)
                                } label: {
                                    Image(systemName: "play.fill")
                                        .font(.caption)
                                        .foregroundColor(.primary)
                                        .frame(width: 34, height: 34)
                                        .background(Color.white)
                                        .clipShape(Circle())
                                        .shadow(color: .black.opacity(0.05), radius: 2, y: 1)
                                }
                                Button {
                                    let full = ex.tokens.map { $0.thai }.joined(separator: " ")
                                    audio.play(audioFile: ex.audioFile, fallbackThaiText: full, slow: true)
                                } label: {
                                    Label("慢速", systemImage: "hourglass")
                                        .font(.caption.weight(.medium))
                                        .foregroundColor(.primary)
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 8)
                                        .background(Color.white)
                                        .clipShape(Capsule())
                                        .shadow(color: .black.opacity(0.05), radius: 2, y: 1)
                                }
                            }
                        }
                        .padding(14)
                        .background(Color.white.opacity(0.75))
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                }
            }
        }
    }

    // MARK: - Bottom Dock
    private var bottomDock: some View {
        HStack(spacing: 10) {
            Button {
                showWordListSheet = true
            } label: {
                VStack(spacing: 3) {
                    Image(systemName: "list.bullet")
                        .font(.system(size: 16, weight: .semibold))
                    Text("词表")
                        .font(.caption2.weight(.medium))
                }
                .foregroundColor(.primary)
                .frame(width: 64, height: 52)
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .shadow(color: .black.opacity(0.05), radius: 4, y: 2)
            }

            Button {
                guard let w = currentWord else { return }
                audio.toggleBrainwash(audioFile: w.audioFile, fallbackThaiText: w.thai, slow: false)
            } label: {
                VStack(spacing: 3) {
                    Image(systemName: "repeat")
                        .font(.system(size: 16, weight: .semibold))
                    Text(audio.isBrainwashLoop ? "停止" : "洗脑")
                        .font(.caption2.weight(.medium))
                }
                .foregroundColor(audio.isBrainwashLoop ? .white : .primary)
                .frame(width: 64, height: 52)
                .background(audio.isBrainwashLoop ? Color.orange : Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .shadow(color: .black.opacity(0.05), radius: 4, y: 2)
            }

            Button {
                audio.toggleRecording()
            } label: {
                VStack(spacing: 2) {
                    Image(systemName: audio.isRecording ? "stop.fill" : "mic")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundColor(.white)
                        .frame(width: 54, height: 54)
                        .background(audio.isRecording ? Color.red : Color.black)
                        .clipShape(Circle())
                        .shadow(color: .black.opacity(0.18), radius: 6, y: 3)
                    Text(audio.isRecording ? "录音中" : "跟读")
                        .font(.caption2.weight(.medium))
                        .foregroundColor(.secondary)
                }
            }
            .offset(y: -8)

            Button {
                if let w = currentWord {
                    store.markMastered(w.id)
                }
                audio.stopAll()
                showMeaning = false
                selectedToken = nil
                if !store.course.words.isEmpty {
                    currentIndex = (currentIndex + 1) % store.course.words.count
                }
            } label: {
                Text("下一词")
                    .font(.headline.weight(.semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
                    .background(Color(red: 0.08, green: 0.56, blue: 0.34))
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .padding(.bottom, 10)
        .background(
            LinearGradient(
                colors: [Color(red: 0.965, green: 0.969, blue: 0.957).opacity(0), Color(red: 0.965, green: 0.969, blue: 0.957)],
                startPoint: .top,
                endPoint: .bottom
            )
        )
    }

    private func showToast(_ msg: String) {
        toastText = msg
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) {
            if toastText == msg { toastText = nil }
        }
    }
}
