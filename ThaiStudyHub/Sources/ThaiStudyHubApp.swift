import SwiftUI

@main
struct ThaiStudyHubApp: App {
    @StateObject private var store = CourseStore()
    @StateObject private var audio = AudioManager()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .environmentObject(audio)
        }
    }
}
