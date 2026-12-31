import Foundation

/// 지난번에 본 포인트. 화면을 열자마자 그리고 뒤에서 새로 받는다. 날짜가 바뀌면 출석과 룰렛이 달라지므로 그날 것만 쓴다.
struct RewardsMemory {
    private struct Saved: Codable { let day: String; let rewards: Rewards }
    let defaults: UserDefaults

    /// 보상의 하루는 서버와 같이 한국 시간 0시에 바뀐다.
    static func day(_ now: Date = .now) -> String {
        var calendar = Calendar.gregorian
        calendar.timeZone = TimeZone(identifier: "Asia/Seoul") ?? .gmt
        let parts = calendar.dateComponents([.year, .month, .day], from: now)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    func load(for owner: String?, now: Date = .now) -> Rewards? {
        guard let data = defaults.data(forKey: key(owner)), let saved = try? JSONDecoder().decode(Saved.self, from: data), saved.day == Self.day(now) else { return nil }
        return saved.rewards
    }

    func save(_ rewards: Rewards?, for owner: String?, now: Date = .now) {
        defaults.set(rewards.flatMap { try? JSONEncoder().encode(Saved(day: Self.day(now), rewards: $0)) }, forKey: key(owner))
    }

    private func key(_ owner: String?) -> String { "ilog.rewards.\(owner ?? "guest")" }
}
