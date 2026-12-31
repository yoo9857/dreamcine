import Foundation

extension Calendar {
    static let gregorian = Calendar(identifier: .gregorian)
}

extension Date {
    /// 고른 날짜 그대로의 yyyy-MM-dd. UTC 로 바꾸면 한국에서는 하루 전 날짜가 된다.
    var plainDate: String {
        let parts = Calendar.gregorian.dateComponents([.year, .month, .day], from: self)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}
