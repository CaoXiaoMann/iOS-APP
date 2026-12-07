import SwiftUI
import UIKit

struct SettingsSheet: View {
    @EnvironmentObject var store: CourseStore
    @Environment(\.dismiss) private var dismiss

    @State private var urlInput = ""
    @State private var jsonInput = ""
    var onMessage: (String) -> Void

    var body: some View {
        NavigationView {
            Form {
                Section("进度同步回传给 Gemini") {
                    Text(store.exportProgressSummary())
                        .font(.caption)
                        .foregroundColor(.secondary)
                    Button("一键复制今日进度") {
                        UIPasteboard.general.string = store.exportProgressSummary()
                        onMessage("已复制今日进度，可直接粘贴发给我")
                        dismiss()
                    }
                }

                Section("GitHub 远程更新课程（免重编 IPA）") {
                    TextField("粘贴 GitHub Raw lessons.json 链接", text: $urlInput)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Button("保存并立即同步") {
                        store.saveGitHubURL(urlInput)
                        store.syncFromGitHub()
                    }
                    if !store.statusMessage.isEmpty {
                        Text(store.statusMessage)
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }

                Section("本地粘贴 JSON 导入新课程") {
                    TextEditor(text: $jsonInput)
                        .frame(height: 110)
                        .font(.caption)
                    Button("导入 JSON") {
                        if store.importJSONString(jsonInput) {
                            onMessage("已导入新课程")
                            dismiss()
                        }
                    }
                }
            }
            .navigationTitle("同步与设置")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { urlInput = store.githubRawURL }
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("关闭") { dismiss() }
                }
            }
        }
    }
}
