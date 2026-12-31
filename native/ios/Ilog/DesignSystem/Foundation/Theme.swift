import SwiftUI

/// 색은 웹의 다크 토큰(packages/ui/src/tokens)과 같다. 강조색만 로고의 네온 레드를 쓴다.
enum Theme {
    static let background = Color(hex: 0x0B0B10)
    static let elevated = Color(hex: 0x16161D)
    static let overlay = Color(hex: 0x21212B)
    static let text = Color(hex: 0xF4F4F7)
    static let secondary = Color(hex: 0xBCBCC9)
    static let muted = Color(hex: 0x9C9CAA)
    static let line = Color(hex: 0x2A2A35)
    static let danger = Color(hex: 0xFF7A7A)
    /// 흰 글자를 얹어도 대비가 4.5:1 을 넘는 레드.
    static let brand = Color(hex: 0xE0121B)
    /// 어두운 바탕 위의 글자와 아이콘에 쓰는 밝은 레드.
    static let brandBright = Color(hex: 0xFF4B4B)
    /// VIP 에만 쓰는 금색. 검은 글자를 얹는다.
    static let vip = Color(hex: 0xF4CE83)
    static let vipGradient = LinearGradient(colors: [Color(hex: 0xFBE6B4), vip, Color(hex: 0xD9A441)], startPoint: .topLeading, endPoint: .bottomTrailing)

    /// 바깥 면이 안쪽 면보다 항상 더 둥글다.
    enum Radius {
        static let small: CGFloat = 8
        static let medium: CGFloat = 14
        static let large: CGFloat = 22
    }

    /// 화면 좌우 여백. 모든 줄이 같은 선에서 시작한다.
    static let gutter: CGFloat = 20
}

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }

    init(_ ambient: AmbientColor) { self.init(.sRGB, red: ambient.red, green: ambient.green, blue: ambient.blue) }
}
