import Foundation

struct Conversation: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let other: PublicUser
    let startedByMe: Bool
    let lastMessageAt: Date
    let lastMessagePreview: String
    let lastMessageMine: Bool
    var unread: Int
}

/// 대화 머리. 입력창을 열지, 왜 닫혔는지는 서버가 정한다.
struct ConversationDetail: Decodable, Hashable, Sendable {
    let summary: Conversation
    /// 신고에 쓰는 상대 id.
    let otherId: String
    let canSend: Bool
    let denial: ErrorCode?

    private enum CodingKeys: String, CodingKey { case otherId, canSend, denial }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        summary = try Conversation(from: decoder)
        otherId = try container.decode(String.self, forKey: .otherId)
        canSend = try container.decode(Bool.self, forKey: .canSend)
        denial = try container.decodeIfPresent(ErrorCode.self, forKey: .denial)
    }

    var closedReason: String? {
        guard !canSend else { return nil }
        return switch denial {
        case .dmClosed: "상대가 지금은 메시지를 받지 않아요."
        case .dmFollowersOnly: "팔로워의 메시지만 받는 크리에이터예요. 팔로우한 뒤 보내 주세요."
        case .dmNotCreator: "크리에이터에게만 메시지를 보낼 수 있어요."
        case .socialBlocked: "차단된 관계라 메시지를 보낼 수 없어요."
        default: "지금은 메시지를 보낼 수 없어요."
        }
    }
}
