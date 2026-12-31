import SwiftUI

/// 사진이 없으면 이름의 첫 글자를 보여 준다. 여러 사람이 같은 회색 그림으로 보이지 않는다.
struct Avatar: View {
    let url: URL?
    var name = ""
    var size: CGFloat = 36

    var body: some View {
        Group {
            if url == nil, let initial = name.first {
                Text(String(initial).uppercased())
                    .font(.system(size: size * 0.42, weight: .bold)).foregroundStyle(.white)
                    .frame(width: size, height: size)
                    .background(LinearGradient(colors: [Theme.brandBright, Theme.brand.opacity(0.7)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .accessibilityHidden(true)
            } else {
                RemoteImage(url: url, symbol: "person.fill").frame(width: size, height: size)
            }
        }
        .clipShape(.circle)
    }
}
