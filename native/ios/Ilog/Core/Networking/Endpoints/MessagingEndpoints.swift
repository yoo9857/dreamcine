import Foundation

private struct StartBody: Encodable { let handle: String; let body: String }

extension Endpoint where Response == Page<Conversation> {
    static func conversations(cursor: String?) -> Self { Endpoint(path: ["conversations"], query: paging(cursor)) }
}

extension Endpoint where Response == ConversationDetail {
    static func conversation(_ id: String) -> Self { Endpoint(path: ["conversations", id]) }
}

extension Endpoint where Response == Page<DirectMessage> {
    /// `cursor` 는 과거 쪽, `after` 는 그 메시지 이후. 한 쪽 안에서는 오래된 순이다.
    static func messages(_ conversation: String, cursor: String? = nil, after: String? = nil) -> Self {
        let tail = after.map { [URLQueryItem(name: "after", value: $0)] } ?? []
        return Endpoint(path: ["conversations", conversation, "messages"], query: paging(cursor, limit: 40) + tail)
    }
}

extension Endpoint where Response == DirectMessage {
    static func sendMessage(_ text: String, to conversation: String) -> Self {
        Endpoint(method: .post, path: ["conversations", conversation, "messages"], body: .json(["body": text]))
    }
}

extension Endpoint where Response == StartedConversation {
    static func startConversation(with handle: String, text: String) -> Self {
        Endpoint(method: .post, path: ["conversations"], body: .json(StartBody(handle: handle, body: text)))
    }
}

extension Endpoint where Response == UnreadCount {
    static var unreadMessages: Self { Endpoint(path: ["messages", "unread"]) }
}

extension Endpoint where Response == NoContent {
    static func markConversationRead(_ id: String) -> Self { Endpoint(method: .post, path: ["conversations", id, "read"]) }
}

extension Endpoint where Response == MessagingPreference {
    static var messagingPreference: Self { Endpoint(path: ["account", "messaging"]) }
    static func updateMessaging(_ policy: DmPolicy) -> Self {
        Endpoint(method: .patch, path: ["account", "messaging"], body: .json(MessagingPreference(dmPolicy: policy)))
    }
}

extension Endpoint where Response == ConsentPreferences {
    static func updateMarketing(_ isOn: Bool) -> Self {
        Endpoint(method: .patch, path: ["account", "consents"], body: .json(["marketing": isOn]))
    }
}
