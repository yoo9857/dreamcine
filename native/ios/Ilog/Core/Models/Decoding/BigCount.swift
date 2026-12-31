import Foundation

/// 조회수는 BigInt 라 문자열로 온다.
struct BigCount: Codable, Hashable, Sendable {
    let value: Int

    init(_ value: Int) { self.value = value }

    func encode(to encoder: any Encoder) throws {
        var container = encoder.singleValueContainer()
        try container.encode(value)
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let number = try? container.decode(Int.self) { value = number; return }
        value = Int(try container.decode(String.self)) ?? 0
    }
}
