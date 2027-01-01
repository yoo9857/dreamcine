import Foundation

/// 본 시간을 모아 두었다가 알린다. 재생기는 10초마다 말하고, 서버는 1분에 12번까지 듣는다.
/// 끊겨서 보내지 못한 것은 남겨 두었다가 다음에 함께 보낸다.
actor WatchReports {
    private struct Key: Hashable { let episodeID: String; let isFromHome: Bool }

    static let enough = 30.0
    /// 서버의 `WATCH_REPORT_MAX_SEC`. `ContractTests` 가 같은지 본다.
    static let most = 90

    private var viewer: String?
    private var waiting: [Key: Double] = [:]
    private var isSending = false
    private let send: @Sendable (_ episodeID: String, _ seconds: Int, _ isFromHome: Bool) async throws -> Void

    init(send: @escaping @Sendable (_ episodeID: String, _ seconds: Int, _ isFromHome: Bool) async throws -> Void) { self.send = send }

    func add(_ episodeID: String, seconds: Double, isFromHome: Bool, by viewer: String) async {
        // 앞사람이 본 시간을 뒷사람의 것으로 보내지 않는다.
        if self.viewer != viewer { (self.viewer, waiting) = (viewer, [:]) }
        waiting[Key(episodeID: episodeID, isFromHome: isFromHome), default: 0] += seconds
        if waiting.values.reduce(0, +) >= Self.enough { await flush() }
    }

    func flush() async {
        guard !isSending else { return }
        isSending = true
        defer { isSending = false }
        for key in Array(waiting.keys) {
            // 한 번에 받는 시간에 한도가 있다. 1초가 안 되는 나머지는 다음으로 넘긴다.
            while let left = waiting[key], left >= 1 {
                let part = min(Self.most, Int(left))
                do {
                    try await send(key.episodeID, part, key.isFromHome)
                } catch {
                    guard let failure = APIError.from(error), !failure.isTransient else { return }
                    // 받아 주지 않는 것(내려간 작품)을 들고 있으면 뒤의 것까지 막힌다.
                    waiting[key] = nil
                    break
                }
                if let now = waiting[key] { waiting[key] = max(0, now - Double(part)) }
            }
        }
    }
}
