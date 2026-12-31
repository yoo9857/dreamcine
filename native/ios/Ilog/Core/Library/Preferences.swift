import Foundation
import Observation

/// 첫 실행 때 정하고 설정에서 바꾸는 것들. 이 기기에만 저장한다.
@MainActor @Observable
final class Preferences {
    private(set) var isOnboarded: Bool
    var audience: Audience { didSet { defaults.set(audience.rawValue, forKey: Key.audience) } }
    var recordsActivity: Bool { didSet { defaults.set(recordsActivity, forKey: Key.activity) } }

    /// `nil` 이면 아직 묻지 않았다. 건너뛰면 빈 값이 된다.
    var taste: TasteProfile? { didSet { write(taste, Key.taste) } }
    /// 고른 장르의 작품. 다음에 켤 때 기다리지 않고 바로 순서를 정하려고 남겨 둔다.
    var genreWorks: [String: Genre] { didSet { write(genreWorks, Key.genreWorks) } }

    private let defaults: UserDefaults
    private enum Key {
        static let taste = "ilog.taste"
        static let genreWorks = "ilog.genreWorks"
        static let onboarded = "ilog.onboarded"
        static let audience = "ilog.audience"
        static let activity = "ilog.recordsActivity"
    }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        isOnboarded = defaults.bool(forKey: Key.onboarded)
        // 아직 고르지 않았다면 가장 좁게 시작한다.
        audience = defaults.string(forKey: Key.audience).flatMap(Audience.init) ?? .child
        recordsActivity = defaults.bool(forKey: Key.activity)
        taste = defaults.data(forKey: Key.taste).flatMap { try? JSONDecoder().decode(TasteProfile.self, from: $0) }
        genreWorks = defaults.data(forKey: Key.genreWorks).flatMap { try? JSONDecoder().decode([String: Genre].self, from: $0) } ?? [:]
    }

    private func write(_ value: some Encodable, _ key: String) { defaults.set(try? JSONEncoder().encode(value), forKey: key) }

    func finishOnboarding() {
        isOnboarded = true
        defaults.set(true, forKey: Key.onboarded)
    }
}
