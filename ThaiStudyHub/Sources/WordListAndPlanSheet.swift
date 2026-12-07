import SwiftUI

struct WordListAndPlanSheet: View {
    @EnvironmentObject var store: CourseStore
    @EnvironmentObject var audio: AudioManager
    @Environment(\.dismiss) private var dismiss

    @Binding var currentIndex: Int
    @State private var tab = 0
    @State private var newThai = ""
    @State private var newPhonetic = ""
    @State private var newMeaning = ""

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                Picker("视图", selection: $tab) {
                    Text("今日词表 (\(store.course.words.count))").tag(0)
                    Text("4 周计划 (\(store.completedDays.count)/28)").tag(1)
                }
                .pickerStyle(.segmented)
                .padding()

                if tab == 0 {
                    List {
                        Section("快速加词") {
                            TextField("泰文（如：กาแฟ）", text: $newThai)
                            TextField("读音提示（如：kaa-fae）", text: $newPhonetic)
                            TextField("中文意思（如：咖啡）", text: $newMeaning)
                            Button("添加到词库") {
                                store.addCustomWord(thai: newThai, phonetic: newPhonetic, meaning: newMeaning)
                                newThai = ""
                                newPhonetic = ""
                                newMeaning = ""
                            }
                        }

                        Section("单词列表") {
                            ForEach(Array(store.course.words.enumerated()), id: \.element.id) { idx, w in
                                HStack {
                                    VStack(alignment: .leading, spacing: 3) {
                                        HStack(spacing: 6) {
                                            Text(w.thai).font(.headline)
                                            Text("[\(w.phonetic)]").font(.caption).foregroundColor(.secondary)
                                            if store.weakWordIDs.contains(w.id) {
                                                Text("卡壳").font(.caption2).foregroundColor(.orange)
                                            }
                                        }
                                        Text(w.senses.first?.meaning ?? "")
                                            .font(.caption)
                                            .foregroundColor(.secondary)
                                    }
                                    Spacer()
                                    Button {
                                        audio.play(audioFile: w.audioFile, fallbackThaiText: w.thai, slow: false)
                                    } label: {
                                        Image(systemName: "speaker.wave.2")
                                    }
                                    .buttonStyle(.borderless)
                                }
                                .contentShape(Rectangle())
                                .onTapGesture {
                                    currentIndex = idx
                                    dismiss()
                                }
                            }
                        }
                    }
                } else {
                    List(store.course.planDays) { day in
                        let done = store.completedDays.contains(day.day)
                        HStack(spacing: 12) {
                            Image(systemName: done ? "checkmark.circle.fill" : "circle")
                                .foregroundColor(done ? Color(red: 0.08, green: 0.56, blue: 0.34) : .secondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Day \(day.day) · \(day.title)")
                                    .font(.subheadline.weight(.semibold))
                                    .strikethrough(done)
                                Text(day.focus)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                        }
                        .contentShape(Rectangle())
                        .onTapGesture {
                            store.togglePlanDay(day.day)
                        }
                    }
                }
            }
            .navigationTitle("词表与学习计划")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }
}
