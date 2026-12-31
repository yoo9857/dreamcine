import Foundation
import Observation

/// 하루치 합계. 무엇을 언제 눌렀는지 하나하나 남기지 않고 더한 값만 둔다.
struct ActivityDay: Codable, Hashable, Sendable {
    var watchSeconds = 0.0
    var completed = 0
    var likes = 0
    var comments = 0
}

/// 동의한 사람의 활동 합계. 이 기기에만 있고 서버로 보내지 않는다.
@MainActor @Observable
final class ActivityLog {
    enum Event: Sendable { case watched(seconds: Double), completed, liked, commented }

    private(set) var days: [String: ActivityDay] = [:]
    private var owner: String
    private var saveTask: Task<Void, Never>?
    private let directory: URL
    private let isEnabled: () -> Bool
    /// 석 달이 지난 합계는 지운다.
    static let keptDays = 90

    init(owner: String? = nil, directory: URL = .applicationSupportDirectory.appending(path: "activity"), isEnabled: @escaping () -> Bool) {
        self.owner = owner ?? "guest"
        self.directory = directory
        self.isEnabled = isEnabled
    }

    func switchUser(to handle: String?) async {
        await saveTask?.value
        owner = handle ?? "guest"
        let (file, current) = (file, owner)
        let loaded = await Task.detached { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode([String: ActivityDay].self, from: $0) } }.value
        if current == owner { days = loaded ?? [:] }
    }

    func record(_ event: Event, on date: Date = .now) {
        guard isEnabled() else { return }
        var day = days[date.plainDate] ?? ActivityDay()
        switch event {
        case .watched(let seconds): day.watchSeconds += max(0, seconds)
        case .completed: day.completed += 1
        case .liked: day.likes += 1
        case .commented: day.comments += 1
        }
        days[date.plainDate] = day
        let oldest = date.addingTimeInterval(-Double(Self.keptDays) * 86_400).plainDate
        days = days.filter { $0.key >= oldest }
        save()
    }

    func clear() { days = [:]; save() }

    /// 오늘까지 이레. 활동이 없던 날도 0 으로 채운다.
    func week(endingAt now: Date = .now) -> [(date: Date, day: ActivityDay)] {
        (0..<7).reversed().map { offset in
            let date = Calendar.gregorian.date(byAdding: .day, value: -offset, to: now) ?? now
            return (date, days[date.plainDate] ?? ActivityDay())
        }
    }

    /// 하루도 빠지지 않고 본 날수. 오늘 아직 안 봤다고 끊긴 것으로 치지 않는다.
    func streak(at now: Date = .now) -> Int {
        var count = 0
        for offset in 0..<Self.keptDays {
            guard let date = Calendar.gregorian.date(byAdding: .day, value: -offset, to: now) else { break }
            if (days[date.plainDate]?.watchSeconds ?? 0) > 0 { count += 1 } else if offset > 0 { break }
        }
        return count
    }

    private var file: URL { directory.appending(path: "\(owner).json") }

    private func save() {
        saveTask?.cancel()
        let (snapshot, file, directory) = (days, file, directory)
        saveTask = Task.detached(priority: .utility) {
            try? await Task.sleep(for: .milliseconds(500))
            guard !Task.isCancelled else { return }
            try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            do {
                try JSONEncoder().encode(snapshot).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            } catch {
                Log.session.error("활동 기록 저장 실패")
            }
        }
    }
}
