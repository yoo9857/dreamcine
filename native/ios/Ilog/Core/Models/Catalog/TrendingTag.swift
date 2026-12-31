import Foundation

struct TrendingTag: Decodable, Hashable, Sendable, Identifiable {
    let name: String
    let useCount: Int
    var id: String { name }
}
