import Foundation

struct DirectMessage: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let conversationId: String
    let senderId: String
    let body: String
    let createdAt: Date
    let mine: Bool

    static let maxLength = 2000
}

struct StartedConversation: Decodable, Hashable, Sendable {
    let conversationId: String
    let message: DirectMessage
}

struct UnreadCount: Decodable, Hashable, Sendable {
    let count: Int
}
