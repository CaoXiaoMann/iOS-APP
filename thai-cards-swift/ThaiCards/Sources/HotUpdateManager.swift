import CryptoKit
import Foundation
import Network

/// Z210+ 正式版热更新引擎：
/// 1) 内置版本号从 Resources/www/content-version.txt 动态读取（绝不硬编）；
/// 2) **P0 修复**：state.json 中旧的 currentVersion 若 <= 内置版本（或非法），必须以内置为准并清理过期目录，
///    严禁旧版 750 内容目录覆盖包内 Z210 3000 主书！
/// 3) 清单重试 2 次，单文件重试 3 次带退避；
/// 4) 失败保留 staging/<version>/，单轮内缓存 SHA-256；
/// 5) 非 HTML 文件检测首页 HTML 回退（htmlFallback），立即报 fail 不浪费重试；
/// 6) 完整接线 selftest + 25s 看门狗：自检失败自动回退 previousVersion 并写入 failed-versions.json；
/// 7) 下载中（如 31%）绝不替换当前运行内容，仅写 pendingVersion 下次冷启应用。
@MainActor
final class HotUpdateManager: ObservableObject {
    @Published private(set) var currentVersion: String = "00000000-0"
    @Published private(set) var isUsingBundledContent: Bool = true
    @Published private(set) var stateName: String = "idle"
    @Published private(set) var progress: Double = 0
    @Published private(set) var lastStage: String?
    @Published private(set) var lastReason: String?
    @Published private(set) var lastCheckISO: String?

    var onStatus: (([String: Any]) -> Void)?
    var onRollback: (() -> Void)?

    private let baseURL = URL(string: "https://taiyu-cards.pages.dev/app-content/")!
    private let manifestURL = URL(string: "https://taiyu-cards.pages.dev/app-content/manifest.json")!
    private let shellVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "2.0.3"
    private let maxSingleBytes: Int64 = 32 * 1024 * 1024
    private let maxTotalBytes: Int64 = 128 * 1024 * 1024
    private let fm = FileManager.default
    private var checking = false
    private var lastCheckDate: Date?
    private let iso = ISO8601DateFormatter()

    struct Manifest: Decodable {
        struct FileEntry: Decodable {
            let path: String
            let size: Int64
            let sha256: String
        }
        let contentVersion: String
        let minShellVersion: String?
        let files: [FileEntry]
    }

    private struct PersistedState: Codable {
        var currentVersion: String?
        var previousVersion: String?
        var pendingVersion: String?
        var candidateToVerify: String?
        var lastCheck: Date?
    }

    private var rootDir: URL {
        fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("TaiyuContent", isDirectory: true)
    }
    private var versionsDir: URL { rootDir.appendingPathComponent("versions", isDirectory: true) }
    private var stagingDir: URL { rootDir.appendingPathComponent("staging", isDirectory: true) }
    private var stateURL: URL { rootDir.appendingPathComponent("state.json") }
    private var failuresURL: URL { rootDir.appendingPathComponent("failed-versions.json") }

    static func readBundledVersion() -> String {
        guard let url = Bundle.main.resourceURL?.appendingPathComponent("www/content-version.txt"),
              let text = try? String(contentsOf: url, encoding: .utf8) else {
            return "bundled"
        }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? "bundled" : trimmed
    }

    init() {
        try? fm.createDirectory(at: versionsDir, withIntermediateDirectories: true)
        try? fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        let bundled = Self.readBundledVersion()
        currentVersion = bundled
        isUsingBundledContent = true
        if var st = loadState() {
            lastCheckDate = st.lastCheck
            if let d = st.lastCheck { lastCheckISO = iso.string(from: d) }
            if let cur = st.currentVersion, !cur.isEmpty {
                if isSafeVersion(cur) && isSafeVersion(bundled) && compareContentVersion(cur, bundled) > 0 {
                    currentVersion = cur
                    isUsingBundledContent = false
                } else {
                    // 旧壳遗留或低于内置版本：强制回退内置版并清理过期目录，防止 750 覆盖 3000
                    st.currentVersion = nil
                    st.previousVersion = nil
                    if let p = st.pendingVersion, !isSafeVersion(p) || (isSafeVersion(bundled) && compareContentVersion(p, bundled) <= 0) {
                        st.pendingVersion = nil
                    }
                    st.candidateToVerify = nil
                    saveState(st)
                    pruneOldVersions(state: st)
                }
            }
        }
    }

    func activeContentDir() -> URL? {
        let bundled = Self.readBundledVersion()
        if !isUsingBundledContent,
           isSafeVersion(currentVersion),
           (!isSafeVersion(bundled) || compareContentVersion(currentVersion, bundled) > 0) {
            let dir = versionsDir.appendingPathComponent(currentVersion, isDirectory: true)
            let idx = dir.appendingPathComponent("index.html")
            if fm.fileExists(atPath: idx.path) { return dir }
        }
        isUsingBundledContent = true
        return Bundle.main.resourceURL?.appendingPathComponent("www")
    }

    func applyPendingVersionAtLaunch() {
        guard var st = loadState(), let pending = st.pendingVersion else { return }
        let bundled = Self.readBundledVersion()
        if isSafeVersion(bundled) && (!isSafeVersion(pending) || compareContentVersion(pending, bundled) <= 0) {
            st.pendingVersion = nil
            saveState(st)
            pruneOldVersions(state: st)
            return
        }
        let idx = versionsDir.appendingPathComponent(pending).appendingPathComponent("index.html")
        let idxSize = (try? fm.attributesOfItem(atPath: idx.path)[.size] as? NSNumber)?.int64Value ?? 0
        if fm.fileExists(atPath: idx.path), idxSize > 0 {
            st.previousVersion = st.currentVersion
            st.currentVersion = pending
            st.pendingVersion = nil
            st.candidateToVerify = pending
            currentVersion = pending
            isUsingBundledContent = false
            saveState(st)
        } else {
            st.pendingVersion = nil
            saveState(st)
        }
    }

    func armSelfTestWatchdog(timeout: TimeInterval = 25) {
        guard loadState()?.candidateToVerify != nil else { return }
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(timeout * 1_000_000_000))
            guard let self, self.loadState()?.candidateToVerify != nil else { return }
            self.reportSelfTest(wordPoolCount: 0, engineReady: false, fatalError: true)
        }
    }

    /// 网页初始化后自检回传：不通过则回退 previousVersion（无则回内置 www）并 markFailed 标记该版。
    func reportSelfTest(wordPoolCount: Int, engineReady: Bool, fatalError: Bool) {
        guard var st = loadState(), let candidate = st.candidateToVerify else { return }
        let passed = !fatalError && wordPoolCount > 0 && engineReady
        st.candidateToVerify = nil
        if !passed {
            let bundled = Self.readBundledVersion()
            if let prev = st.previousVersion,
               isSafeVersion(prev),
               (!isSafeVersion(bundled) || compareContentVersion(prev, bundled) > 0) {
                st.currentVersion = prev
                currentVersion = prev
                isUsingBundledContent = false
            } else {
                st.currentVersion = nil
                currentVersion = bundled
                isUsingBundledContent = true
            }
            st.previousVersion = nil
            markFailedVersion(candidate)
            saveState(st)
            pruneOldVersions(state: st)
            emitFailed(stage: "verify", reason: "新版自检失败已回退：\(candidate)")
            onRollback?()
            return
        }
        saveState(st)
        pruneOldVersions(state: st)
    }

    func checkForUpdate(manual: Bool) async {
        guard !checking else {
            emitStatus(stateName, progress: progress, stage: lastStage, reason: lastReason)
            return
        }
        if !manual, let last = lastCheckDate, Date().timeIntervalSince(last) < 6 * 3600 { return }
        checking = true
        defer { checking = false }

        do {
            let manifest = try await fetchManifestWithRetry(attempts: 2)
            let sanitizedPaths = manifest.files.compactMap { sanitizeRelPath($0.path) }
            guard isSafeVersion(manifest.contentVersion), !manifest.files.isEmpty,
                  sanitizedPaths.count == manifest.files.count,
                  manifest.files.allSatisfy({ $0.size >= 0 }),
                  sanitizedPaths.contains("index.html"),
                  Set(sanitizedPaths).count == sanitizedPaths.count else {
                emitFailed(stage: "check", reason: "版本清单无效")
                return
            }
            // 已下载好待下次冷启应用的同版本：不重复整包下载，直接报 readyToApply
            if loadState()?.pendingVersion == manifest.contentVersion,
               fm.fileExists(atPath: versionsDir.appendingPathComponent(manifest.contentVersion)
                   .appendingPathComponent("index.html").path) {
                markChecked()
                emitStatus("readyToApply", progress: 1)
                return
            }
            if let minShell = manifest.minShellVersion,
               shellVersion.compare(minShell, options: .numeric) == .orderedAscending {
                emitStatus("shellTooOld", progress: 0)
                return
            }
            if isSafeVersion(currentVersion), compareContentVersion(manifest.contentVersion, currentVersion) <= 0 {
                markChecked()
                emitStatus("upToDate", progress: 1)
                return
            }
            if isFailedVersion(manifest.contentVersion) {
                if !manual {
                    emitFailed(stage: "verify", reason: "该版本此前校验失败，已暂停自动重试")
                    return
                }
                clearFailedVersion(manifest.contentVersion)
            }
            let total = manifest.files.reduce(Int64(0)) { $0 + max(0, $1.size) }
            guard total <= maxTotalBytes else {
                emitFailed(stage: "check", reason: "更新包超出大小上限")
                return
            }

            let targetStaging = stagingDir.appendingPathComponent(manifest.contentVersion, isDirectory: true)
            try fm.createDirectory(at: targetStaging, withIntermediateDirectories: true)
            let activeDir = activeContentDir()
            var shaCache: [String: String] = [:]

            var reuseSource: [String: URL] = [:]
            var needBytes: Int64 = 0
            for file in manifest.files {
                guard let rel = sanitizeRelPath(file.path) else {
                    emitFailed(stage: "check", reason: "文件路径无效：\(file.path)")
                    return
                }
                if canReuse(file, in: targetStaging, cache: &shaCache) {
                    reuseSource[rel] = targetStaging.appendingPathComponent(rel)
                } else if let activeDir, canReuse(file, in: activeDir, cache: &shaCache) {
                    reuseSource[rel] = activeDir.appendingPathComponent(rel)
                } else {
                    needBytes += max(0, file.size)
                }
            }

            if needBytes > 5 * 1024 * 1024, await isExpensiveNetwork() {
                emitStatus("deferredCellular", progress: 0)
                return
            }

            var completed: Int64 = 0
            let denom = max(1, total)
            for file in manifest.files {
                guard let rel = sanitizeRelPath(file.path) else { continue }
                let dest = targetStaging.appendingPathComponent(rel)
                try fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)

                if let cached = reuseSource[rel] {
                    if cached.standardizedFileURL != dest.standardizedFileURL {
                        try? fm.removeItem(at: dest)
                        try fm.copyItem(at: cached, to: dest)
                    }
                } else {
                    var url = baseURL.appendingPathComponent(manifest.contentVersion)
                    for part in rel.split(separator: "/") {
                        url = url.appendingPathComponent(String(part))
                    }
                    guard url.scheme == "https", url.host == "taiyu-cards.pages.dev" else {
                        emitFailed(stage: "check", reason: "更新地址不安全")
                        return
                    }
                    let data = try await fetchFileWithRetry(url: url, relPath: rel, expected: file, attempts: 3)
                    try data.write(to: dest, options: .atomic)
                }
                completed += max(0, file.size)
                emitStatus("downloading", progress: min(1, Double(completed) / Double(denom)))
            }

            let finalDir = versionsDir.appendingPathComponent(manifest.contentVersion, isDirectory: true)
            try? fm.removeItem(at: finalDir)
            try fm.moveItem(at: targetStaging, to: finalDir)
            guard fm.fileExists(atPath: finalDir.appendingPathComponent("index.html").path) else {
                emitFailed(stage: "verify", reason: "应用前缺少 index.html")
                return
            }
            var st = loadState() ?? PersistedState()
            st.pendingVersion = manifest.contentVersion
            st.lastCheck = Date()
            lastCheckDate = st.lastCheck
            lastCheckISO = iso.string(from: st.lastCheck!)
            saveState(st)
            pruneOldVersions(state: st)
            emitStatus("readyToApply", progress: 1)
        } catch let e as UpdateError {
            emitFailed(stage: e.stage, reason: e.shortReason)
        } catch {
            emitFailed(stage: "download", reason: error.localizedDescription)
        }
    }

    private enum UpdateError: Error {
        case htmlFallback(String), hashMismatch(String), httpStatus(Int, String), tooLarge(String)
        var stage: String {
            switch self {
            case .htmlFallback, .hashMismatch: return "verify"
            case .tooLarge: return "check"
            case .httpStatus: return "download"
            }
        }
        var shortReason: String {
            switch self {
            case .htmlFallback(let p): return "网页回退：\(p)"
            case .hashMismatch(let p): return "文件校验失败：\(p)"
            case .httpStatus(let code, let p): return "HTTP \(code)：\(p)"
            case .tooLarge(let p): return "文件过大：\(p)"
            }
        }
    }

    private func fetchManifestWithRetry(attempts: Int) async throws -> Manifest {
        var lastErr: Error = URLError(.badServerResponse)
        for attempt in 1...max(1, attempts) {
            do {
                var req = URLRequest(url: manifestURL, timeoutInterval: 25)
                req.cachePolicy = .reloadIgnoringLocalCacheData
                let (data, resp) = try await URLSession.shared.data(for: req)
                let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
                guard (200...299).contains(code) else { throw UpdateError.httpStatus(code, "manifest.json") }
                return try JSONDecoder().decode(Manifest.self, from: data)
            } catch {
                lastErr = error
                if attempt < attempts { try? await Task.sleep(nanoseconds: UInt64(attempt) * 600_000_000) }
            }
        }
        throw lastErr
    }

    private func fetchFileWithRetry(url: URL, relPath: String, expected: Manifest.FileEntry, attempts: Int) async throws -> Data {
        guard expected.size <= maxSingleBytes else { throw UpdateError.tooLarge(relPath) }
        var lastErr: Error = URLError(.cannotLoadFromNetwork)
        for attempt in 1...max(1, attempts) {
            do {
                var req = URLRequest(url: url, timeoutInterval: 60)
                req.cachePolicy = .reloadIgnoringLocalCacheData
                let (data, resp) = try await URLSession.shared.data(for: req)
                let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
                guard (200...299).contains(code) else { throw UpdateError.httpStatus(code, relPath) }
                let lowerRel = relPath.lowercased()
                if !lowerRel.hasSuffix(".html") && !lowerRel.hasSuffix(".htm") {
                    let prefix = String(data: data.prefix(256), encoding: .utf8)?
                        .trimmingCharacters(in: .whitespacesAndNewlines).lowercased() ?? ""
                    if prefix.hasPrefix("<!doctype html") || prefix.hasPrefix("<html") {
                        throw UpdateError.htmlFallback(relPath)
                    }
                }
                guard Int64(data.count) == expected.size,
                      sha256Hex(data) == expected.sha256.lowercased() else {
                    throw UpdateError.hashMismatch(relPath)
                }
                return data
            } catch let e as UpdateError {
                if case .htmlFallback = e { throw e }
                lastErr = e
            } catch {
                lastErr = error
            }
            if attempt < attempts { try? await Task.sleep(nanoseconds: UInt64(attempt) * 500_000_000) }
        }
        throw lastErr
    }

    private func canReuse(_ file: Manifest.FileEntry, in root: URL, cache: inout [String: String]) -> Bool {
        guard let rel = sanitizeRelPath(file.path) else { return false }
        let u = root.appendingPathComponent(rel)
        let key = u.path
        if let hit = cache[key] { return hit == file.sha256.lowercased() }
        guard let attrSize = (try? fm.attributesOfItem(atPath: u.path)[.size] as? NSNumber)?.int64Value,
              attrSize == file.size,
              let digest = sha256Hex(fileURL: u) else { return false }
        cache[key] = digest
        return digest == file.sha256.lowercased()
    }

    private func sanitizeRelPath(_ path: String) -> String? {
        guard !path.isEmpty, !path.hasPrefix("/"), !path.contains("\\"), !path.contains(":") else { return nil }
        let parts = path.split(separator: "/", omittingEmptySubsequences: false)
        guard parts.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." }) else { return nil }
        return path
    }

    private func isSafeVersion(_ v: String) -> Bool {
        v.range(of: "^[0-9]{8}-[0-9]{1,4}$", options: .regularExpression) != nil
    }

    private func compareContentVersion(_ a: String, _ b: String) -> Int {
        let pa = a.split(separator: "-").compactMap { Int($0) }
        let pb = b.split(separator: "-").compactMap { Int($0) }
        for i in 0..<max(pa.count, pb.count) {
            let x = i < pa.count ? pa[i] : 0
            let y = i < pb.count ? pb[i] : 0
            if x != y { return x < y ? -1 : 1 }
        }
        return 0
    }

    private func sha256Hex(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    /// 流式分块计算文件 SHA-256（64KB 缓冲），避免大文件整包载入内存。
    private func sha256Hex(fileURL: URL) -> String? {
        guard let stream = InputStream(url: fileURL) else { return nil }
        stream.open()
        defer { stream.close() }
        var hasher = SHA256()
        let bufferSize = 64 * 1024
        let buffer = UnsafeMutablePointer<UInt8>.allocate(capacity: bufferSize)
        defer { buffer.deallocate() }
        while stream.hasBytesAvailable {
            let read = stream.read(buffer, maxLength: bufferSize)
            if read < 0 { return nil }
            if read == 0 { break }
            hasher.update(bufferPointer: UnsafeRawBufferPointer(start: buffer, count: read))
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    private func isExpensiveNetwork() async -> Bool {
        final class Gate: @unchecked Sendable {
            private let lock = NSLock(); private var done = false
            func claim() -> Bool { lock.lock(); defer { lock.unlock() }; if done { return false }; done = true; return true }
        }
        let gate = Gate()
        return await withCheckedContinuation { cont in
            let mon = NWPathMonitor()
            mon.pathUpdateHandler = { path in
                guard gate.claim() else { return }
                mon.pathUpdateHandler = nil; mon.cancel()
                cont.resume(returning: path.isExpensive || path.isConstrained)
            }
            mon.start(queue: DispatchQueue(label: "taiyu.net-check"))
            // 监视器异常不回调时 3 秒兜底放行，检查不无限挂起
            DispatchQueue.global().asyncAfter(deadline: .now() + 3) {
                guard gate.claim() else { return }
                mon.pathUpdateHandler = nil; mon.cancel()
                cont.resume(returning: false)
            }
        }
    }

    private func markChecked() {
        var st = loadState() ?? PersistedState()
        st.lastCheck = Date(); lastCheckDate = st.lastCheck; lastCheckISO = iso.string(from: st.lastCheck!)
        saveState(st)
    }

    private func emitFailed(stage: String, reason: String) {
        markChecked()
        let cleaned = reason.replacingOccurrences(of: #"https?://\S+"#, with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        emitStatus("failed", progress: 0, stage: stage, reason: String(cleaned.prefix(60)))
    }

    private func emitStatus(_ state: String, progress: Double, stage: String? = nil, reason: String? = nil) {
        stateName = state; self.progress = progress; lastStage = stage; lastReason = reason
        var payload: [String: Any] = [
            "state": state,
            "currentVersion": currentVersion,
            "progress": progress.isFinite ? min(1, max(0, progress)) : 0,
        ]
        if let stage, !stage.isEmpty { payload["stage"] = stage }
        if let reason, !reason.isEmpty { payload["reason"] = reason }
        if let lastCheckISO { payload["lastCheck"] = lastCheckISO }
        onStatus?(payload)
    }

    private func pruneOldVersions(state: PersistedState) {
        let keep = Set([state.currentVersion, state.previousVersion, state.pendingVersion].compactMap { $0 })
        if let dirs = try? fm.contentsOfDirectory(at: versionsDir, includingPropertiesForKeys: nil) {
            for d in dirs where !keep.contains(d.lastPathComponent) { try? fm.removeItem(at: d) }
        }
        // staging 只保留待应用/当前版的断点续传目录，旧版残留一并清，避免占空间
        if let dirs = try? fm.contentsOfDirectory(at: stagingDir, includingPropertiesForKeys: nil) {
            for d in dirs where !keep.contains(d.lastPathComponent) { try? fm.removeItem(at: d) }
        }
    }

    private func loadState() -> PersistedState? {
        guard let d = try? Data(contentsOf: stateURL) else { return nil }
        return try? JSONDecoder().decode(PersistedState.self, from: d)
    }
    private func saveState(_ st: PersistedState) {
        if let d = try? JSONEncoder().encode(st) { try? d.write(to: stateURL, options: .atomic) }
    }
    private func failedVersions() -> Set<String> {
        (try? JSONDecoder().decode(Set<String>.self, from: Data(contentsOf: failuresURL))) ?? []
    }
    private func isFailedVersion(_ v: String) -> Bool { failedVersions().contains(v) }
    private func markFailedVersion(_ v: String) {
        var set = failedVersions(); set.insert(v)
        if let d = try? JSONEncoder().encode(set) { try? d.write(to: failuresURL, options: .atomic) }
    }
    private func clearFailedVersion(_ v: String) {
        var set = failedVersions(); set.remove(v)
        if let d = try? JSONEncoder().encode(set) { try? d.write(to: failuresURL, options: .atomic) }
    }
}
