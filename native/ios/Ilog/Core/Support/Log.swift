import OSLog

/// 로그는 한 곳에서만 만든다. 사용자 식별 정보는 `privacy: .public` 으로 남기지 않는다.
enum Log {
    private static let subsystem = "kr.signpost.ilog"
    static let network = Logger(subsystem: subsystem, category: "network")
    static let player = Logger(subsystem: subsystem, category: "player")
    static let session = Logger(subsystem: subsystem, category: "session")
}
