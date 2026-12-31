import Foundation

enum Format {
    /// 65 → "1:05", 3700 → "1:01:40"
    static func duration(_ seconds: Int) -> String {
        let value = max(0, seconds)
        let (h, m, s) = (value / 3600, value % 3600 / 60, value % 60)
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }

    /// 한국어 단위로 줄인다. 12_345 → "1.2만"
    static func count(_ value: Int) -> String {
        switch value {
        case ..<10_000: value.formatted(.number.locale(.korean))
        case ..<100_000_000: compact(value, unit: 10_000, suffix: "만")
        default: compact(value, unit: 100_000_000, suffix: "억")
        }
    }

    /// 올림 때문에 "1만" 이 "10000" 처럼 보이지 않도록 소수 첫째 자리에서 버린다.
    private static func compact(_ value: Int, unit: Int, suffix: String) -> String {
        let tenths = value / (unit / 10)
        let whole = tenths / 10
        let rest = tenths % 10
        return rest == 0 || whole >= 100 ? "\(whole)\(suffix)" : "\(whole).\(rest)\(suffix)"
    }

    static func relative(_ date: Date, now: Date = .now) -> String {
        if now.timeIntervalSince(date) < 60 { return "방금" }
        let style = Date.RelativeFormatStyle(presentation: .numeric, unitsStyle: .wide, locale: .korean)
        return date.formatted(style)
    }
}

extension Locale {
    static let korean = Locale(identifier: "ko_KR")
}
