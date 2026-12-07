import Foundation
import Combine

final class CourseStore: ObservableObject {
    @Published var course: CoursePackage
    @Published var weakWordIDs: Set<String> = []
    @Published var masteredWordIDs: Set<String> = []
    @Published var completedDays: Set<Int> = []
    @Published var githubRawURL: String = ""
    @Published var statusMessage: String = ""

    private let weakKey = "thai_weak_ids"
    private let masteredKey = "thai_mastered_ids"
    private let daysKey = "thai_completed_days"
    private let githubKey = "thai_github_raw_url"

    private var cachedCourseURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("lessons_cached.json")
    }

    init() {
        self.course = Self.loadInitialCourse()
        loadUserState()
    }

    private static func loadInitialCourse() -> CoursePackage {
        let docURL = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("lessons_cached.json")
        if let data = try? Data(contentsOf: docURL),
           let decoded = try? JSONDecoder().decode(CoursePackage.self, from: data) {
            return decoded
        }
        if let url = Bundle.main.url(forResource: "lessons", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let decoded = try? JSONDecoder().decode(CoursePackage.self, from: data) {
            return decoded
        }
        return CoursePackage(dayTitle: "第 1 天 · 吃与喝", words: [], planDays: [])
    }

    private func loadUserState() {
        let ud = UserDefaults.standard
        weakWordIDs = Set(ud.stringArray(forKey: weakKey) ?? [])
        masteredWordIDs = Set(ud.stringArray(forKey: masteredKey) ?? [])
        completedDays = Set((ud.array(forKey: daysKey) as? [Int]) ?? [])
        githubRawURL = ud.string(forKey: githubKey) ?? ""
    }

    func toggleWeak(_ id: String) {
        if weakWordIDs.contains(id) {
            weakWordIDs.remove(id)
        } else {
            weakWordIDs.insert(id)
            masteredWordIDs.remove(id)
        }
        UserDefaults.standard.set(Array(weakWordIDs), forKey: weakKey)
        UserDefaults.standard.set(Array(masteredWordIDs), forKey: masteredKey)
    }

    func markMastered(_ id: String) {
        masteredWordIDs.insert(id)
        weakWordIDs.remove(id)
        UserDefaults.standard.set(Array(masteredWordIDs), forKey: masteredKey)
        UserDefaults.standard.set(Array(weakWordIDs), forKey: weakKey)
    }

    func togglePlanDay(_ day: Int) {
        if completedDays.contains(day) {
            completedDays.remove(day)
        } else {
            completedDays.insert(day)
        }
        UserDefaults.standard.set(Array(completedDays), forKey: daysKey)
    }

    func saveGitHubURL(_ url: String) {
        githubRawURL = url.trimmingCharacters(in: .whitespacesAndNewlines)
        UserDefaults.standard.set(githubRawURL, forKey: githubKey)
    }

    func syncFromGitHub() {
        guard let url = URL(string: githubRawURL), !githubRawURL.isEmpty else {
            statusMessage = "请先填写有效的 GitHub Raw JSON 链接"
            return
        }
        statusMessage = "正在从 GitHub 拉取课程..."
        URLSession.shared.dataTask(with: url) { [weak self] data, _, error in
            DispatchQueue.main.async {
                guard let self else { return }
                if let error {
                    self.statusMessage = "同步失败：\(error.localizedDescription)"
                    return
                }
                guard let data,
                      let decoded = try? JSONDecoder().decode(CoursePackage.self, from: data) else {
                    self.statusMessage = "JSON 格式不匹配，请检查 lessons.json 结构"
                    return
                }
                try? data.write(to: self.cachedCourseURL)
                self.course = decoded
                self.statusMessage = "已同步：\(decoded.dayTitle)（共 \(decoded.words.count) 词）"
            }
        }.resume()
    }

    func importJSONString(_ jsonString: String) -> Bool {
        guard let data = jsonString.data(using: .utf8),
              let decoded = try? JSONDecoder().decode(CoursePackage.self, from: data) else {
            statusMessage = "JSON 解析失败，请确认格式完整"
            return false
        }
        try? data.write(to: cachedCourseURL)
        course = decoded
        statusMessage = "已导入：\(decoded.dayTitle)"
        return true
    }

    func addCustomWord(thai: String, phonetic: String, meaning: String) {
        let trimmedThai = thai.trimmingCharacters(in: .whitespacesAndNewlines)
        let trimmedMeaning = meaning.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedThai.isEmpty, !trimmedMeaning.isEmpty else { return }
        let newWord = VocabWord(
            id: "custom_\(Int(Date().timeIntervalSince1970))",
            thai: trimmedThai,
            phonetic: phonetic.trimmingCharacters(in: .whitespacesAndNewlines),
            phonicsTag: "自建生词",
            feynmanTip: "",
            audioFile: "",
            senses: [
                WordSense(
                    id: "s_\(Int(Date().timeIntervalSince1970))",
                    meaning: trimmedMeaning,
                    examples: []
                )
            ]
        )
        course.words.append(newWord)
        if let data = try? JSONEncoder().encode(course) {
            try? data.write(to: cachedCourseURL)
        }
    }

    func exportProgressSummary() -> String {
        let weakWords = course.words.filter { weakWordIDs.contains($0.id) }.map { $0.thai }
        let weakStr = weakWords.isEmpty ? "暂无" : weakWords.joined(separator: "、")
        return "\(course.dayTitle) 掌握 \(masteredWordIDs.count)/\(course.words.count)｜卡壳词：\(weakStr)"
    }
}
