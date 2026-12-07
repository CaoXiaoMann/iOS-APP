import Foundation

struct CoursePackage: Codable {
    var dayTitle: String
    var words: [VocabWord]
    var planDays: [PlanDay]
}

struct VocabWord: Codable, Identifiable, Equatable {
    var id: String
    var thai: String
    var phonetic: String
    var phonicsTag: String
    var feynmanTip: String
    var audioFile: String
    var senses: [WordSense]
}

struct WordSense: Codable, Identifiable, Equatable {
    var id: String
    var meaning: String
    var examples: [ExampleSentence]
}

struct ExampleSentence: Codable, Identifiable, Equatable {
    var id: String
    var chinese: String
    var audioFile: String
    var tokens: [WordToken]
}

struct WordToken: Codable, Identifiable, Equatable {
    var id: String
    var thai: String
    var phonetic: String
    var meaning: String
    var isTarget: Bool
    var audioFile: String
}

struct PlanDay: Codable, Identifiable, Equatable {
    var id: Int { day }
    var day: Int
    var week: Int
    var title: String
    var focus: String
}
