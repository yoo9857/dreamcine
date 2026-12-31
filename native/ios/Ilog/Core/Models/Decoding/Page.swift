import Foundation

/// 커서 페이지. 항목 하나가 깨졌다고 목록 전체를 비우지 않는다.
/// 다만 전부 깨졌다면 계약이 어긋난 것이므로 빈 목록으로 속이지 않고 실패시킨다.
struct Page<Item: Decodable & Sendable>: Decodable, Sendable {
    let items: [Item]
    let nextCursor: String?

    init(items: [Item], nextCursor: String?) {
        self.items = items
        self.nextCursor = nextCursor
    }

    private enum CodingKeys: String, CodingKey { case items, nextCursor }

    private struct Attempt: Decodable {
        let result: Result<Item, any Error>
        init(from decoder: any Decoder) throws { result = Result { try Item(from: decoder) } }
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let attempts = try container.decodeIfPresent([Attempt].self, forKey: .items) ?? []
        items = attempts.compactMap { try? $0.result.get() }
        nextCursor = try container.decodeIfPresent(String.self, forKey: .nextCursor)

        let dropped = attempts.count - items.count
        if dropped > 0 { Log.network.fault("목록에서 \(dropped)개를 읽지 못함: \(String(describing: Item.self), privacy: .public)") }
        if items.isEmpty, let first = attempts.first { _ = try first.result.get() }
    }
}
