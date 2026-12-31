import Foundation
import Observation

@MainActor @Observable
final class RecentSearches {
    private(set) var items: [String]
    private let defaults: UserDefaults
    private static let key = "ilog.recentSearches"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        items = defaults.stringArray(forKey: Self.key) ?? []
    }

    func add(_ text: String) {
        items.removeAll { $0.caseInsensitiveCompare(text) == .orderedSame }
        items = Array(([text] + items).prefix(8))
        defaults.set(items, forKey: Self.key)
    }

    func clear() { items = []; defaults.removeObject(forKey: Self.key) }
}
