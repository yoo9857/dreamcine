import Foundation
import Testing
@testable import Ilog

@MainActor
struct ConversationTests {
    nonisolated private static func message(_ id: String, _ second: Int, mine: Bool = false) -> String {
        #"{"id":"\#(id)","conversationId":"c","senderId":"s","body":"글 \#(id)","createdAt":"2026-12-31T00:00:\#(String(format: "%02d", second)).000Z","mine":\#(mine)}"#
    }

    nonisolated private static func head(canSend: Bool, denial: String) -> String {
        #"{"id":"c","other":{"handle":"kim","displayName":"김","avatarUrl":null,"tier":"GOLD","isVerified":true},"startedByMe":true,"lastMessageAt":"2026-12-31T00:00:00.000Z","lastMessagePreview":"안녕","lastMessageMine":false,"unread":1,"otherId":"u9","canSend":\#(canSend),"denial":\#(denial)}"#
    }

    private func server(canSend: Bool = true, denial: String = "null") -> StubServer {
        StubServer { request in
            switch (request.method, request.path) {
            case ("GET", "/api/conversations/c"): .json(Self.head(canSend: canSend, denial: denial))
            // 서버는 최신 글부터 준다.
            case ("GET", "/api/conversations/c/messages"): .json(#"{"items":[\#(Self.message("b", 2)),\#(Self.message("a", 1))],"nextCursor":null}"#)
            case ("POST", "/api/conversations/c/messages"): .json(Self.message("d", 3, mine: true), status: 201)
            default: .json("{}")
            }
        }
    }

    @Test func messagesReadOldestFirstAndNeverRepeat() async throws {
        let server = server()
        let model = ConversationModel(id: "c", api: server.client())
        await model.load()
        #expect(model.messages.map(\.id) == ["a", "b"])
        try await model.send("답장")
        try await model.send("답장")
        #expect(model.messages.map(\.id) == ["a", "b", "d"])
        #expect(server.requests.contains { $0.path.hasSuffix("/read") })
        #expect(model.detail?.closedReason == nil)
    }

    @Test func closedConversationExplainsWhy() async {
        let model = ConversationModel(id: "c", api: server(canSend: false, denial: #""E_DM_FOLLOWERS_ONLY""#).client())
        await model.load()
        #expect(model.detail?.denial == .dmFollowersOnly)
        #expect(model.detail?.closedReason?.contains("팔로우") == true)
    }
}
