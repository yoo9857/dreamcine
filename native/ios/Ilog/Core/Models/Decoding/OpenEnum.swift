import Foundation

/// 서버가 새 값을 추가해도 이미 배포된 앱이 깨지지 않게 하는 열거형.
/// 앱은 웹과 달리 사용자가 업데이트할 때까지 옛 버전으로 남는다.
protocol OpenEnum: RawRepresentable, Codable, Hashable, Sendable where RawValue == String {
    static var fallback: Self { get }
}

extension OpenEnum {
    init(from decoder: any Decoder) throws {
        let raw = try decoder.singleValueContainer().decode(String.self)
        self = Self(rawValue: raw) ?? .fallback
    }
}
