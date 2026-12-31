import Foundation

/// 재생 위치 신호를 "무엇을 서버에 보낼지" 로 바꾸는 순수 규칙. 웹의 `use-watch-progress.ts` 와 같다.
struct WatchMeter: Equatable, Sendable {
    enum Event: Equatable, Sendable { case countView, save(seconds: Int) }

    /// 누적 30초를 실제로 봐야 조회수 1회. (LIMITS.VIEW_COUNT_MIN_WATCH_S)
    static let viewThreshold = 30.0
    /// 서버 한도는 1분에 10번이다.
    static let saveInterval = 15.0

    private var last: Double?
    private var watched = 0.0
    private var sinceSave = 0.0
    /// 활동 기록에 아직 넘기지 않은 본 시간.
    private(set) var unreported = 0.0
    private var counted = false
    private(set) var savedSecond: Int?

    mutating func tick(at position: Double, isPlaying: Bool) -> [Event] {
        defer { last = position }
        // 탐색으로 건너뛴 구간은 본 시간이 아니다. 배속 재생을 감안해 2초까지는 인정한다.
        guard isPlaying, let last, case let delta = position - last, delta > 0, delta <= 2 else { return [] }
        watched += delta
        sinceSave += delta
        unreported += delta

        var events: [Event] = []
        if !counted, watched >= Self.viewThreshold {
            counted = true
            events.append(.countView)
        }
        if sinceSave >= Self.saveInterval, let save = flush(at: position) { events.append(save) }
        return events
    }

    mutating func takeUnreported() -> Double {
        defer { unreported = 0 }
        return unreported
    }

    /// 멈춤, 화면 이탈, 백그라운드 진입 때 부른다. 바뀐 것이 없으면 보내지 않는다.
    mutating func flush(at position: Double) -> Event? {
        // 영상이 준비되기 전의 위치는 NaN 이고, 그대로 Int 로 바꾸면 앱이 죽는다.
        guard position.isFinite, case let second = Int(position), second > 0, second != savedSecond else { return nil }
        savedSecond = second
        sinceSave = 0
        return .save(seconds: second)
    }
}
