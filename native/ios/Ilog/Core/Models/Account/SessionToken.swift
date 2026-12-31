import Foundation

struct SessionToken: Codable, Hashable, Sendable {
    let name: String
    let value: String
}
