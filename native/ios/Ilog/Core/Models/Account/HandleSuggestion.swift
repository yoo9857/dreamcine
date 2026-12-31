import Foundation

/// 이름에서 아이디 후보를 만든다. 서버의 `rules/handle-suggestion.ts` 와 같은 답을 내야 한다.
/// 이메일 앞부분을 쓰면 메일 주소가 새어 나가므로, 어차피 공개되는 이름만 재료로 쓴다.
enum HandleSuggestion {
    static let maxLength = 20

    private static func table(_ text: String) -> [String] { text.split(separator: " ").map { $0 == "-" ? "" : String($0) } }
    private static let initials = table("g kk n d tt r m b pp s ss - j jj ch k t p h")
    private static let vowels = table("a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i")
    private static let finals = table("- k k k n n n t l k m l l l p l m p p t t ng t t k t p t")

    /// 표기법과 달리 굳어진 성씨. 세 글자 이름의 첫 글자와 '박 감독' 의 성에 쓴다.
    private static let surnames: [Character: String] = [
        "강": "kang", "구": "koo", "권": "kwon", "김": "kim", "노": "noh", "문": "moon", "박": "park", "신": "shin", "안": "ahn",
        "오": "oh", "우": "woo", "유": "yoo", "윤": "yoon", "이": "lee", "임": "lim", "정": "jung", "조": "cho", "최": "choi",
    ]

    /// 옮길 글자가 없으면 빈 문자열이다(한자, 가나, 이모지). 그때는 서버가 아이디를 지어 준다.
    static func make(from name: String) -> String {
        let words = name.precomposedStringWithCanonicalMapping.split { !($0.isLetter || $0.isNumber) }.map(romanize(word:)).filter { !$0.isEmpty }
        let full = words.joined(separator: "_")
        guard full.count > maxLength else { return full }
        // 낱말 중간에서 끊기지 않게, 들어가는 낱말까지만 쓴다.
        let head = full.prefix(maxLength + 1)
        if let cut = head.lastIndex(of: "_"), head.distance(from: head.startIndex, to: cut) >= 3 { return String(head[..<cut]) }
        return String(full.prefix(maxLength))
    }

    private static func romanize(word: Substring) -> String {
        guard let first = word.first else { return "" }
        let isKoreanName = (word.count == 1 || word.count == 3) && word.allSatisfy { syllable(of: $0) != nil }
        return ((isKoreanName ? surnames[first] : nil) ?? romanize(first)) + word.dropFirst().map(romanize).joined()
    }

    private static func romanize(_ character: Character) -> String {
        guard let offset = syllable(of: character) else {
            // 'é' 는 e 와 악센트로 나눈 뒤에도 한 글자로 세므로, 글자가 아니라 유니코드 값마다 본다.
            let plain = String(character).decomposedStringWithCompatibilityMapping.lowercased().unicodeScalars
            return String(String.UnicodeScalarView(plain.filter { ("a"..."z").contains($0) || ("0"..."9").contains($0) }))
        }
        return initials[offset / 588] + vowels[offset % 588 / 28] + finals[offset % 28]
    }

    private static func syllable(of character: Character) -> Int? {
        guard character.unicodeScalars.count == 1, let code = character.unicodeScalars.first?.value, (0xAC00...0xD7A3).contains(code) else { return nil }
        return Int(code) - 0xAC00
    }
}
