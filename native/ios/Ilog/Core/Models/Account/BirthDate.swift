import Foundation

/// 여덟 자리로 적은 생년월일. 날짜 고르기는 기본값이 그대로 저장되기 쉬워, 관람 연령에 쓰는 값은 직접 적게 한다.
enum BirthDate {
    /// 서버에 보낼 yyyy-MM-dd. 없는 날짜, 앞으로 올 날짜, 120년보다 오래된 날짜는 받지 않는다.
    static func plain(from digits: String, now: Date = .now) -> String? {
        guard digits.wholeMatch(of: /[0-9]{8}/) != nil, let number = Int(digits) else { return nil }
        let parts = DateComponents(year: number / 10_000, month: number / 100 % 100, day: number % 100)
        guard let date = Calendar.gregorian.date(from: parts), let oldest = Calendar.gregorian.date(byAdding: .year, value: -120, to: now),
              date <= now, date >= oldest else { return nil }
        let plain = date.plainDate
        return plain.filter(\.isNumber) == digits ? plain : nil
    }
}
