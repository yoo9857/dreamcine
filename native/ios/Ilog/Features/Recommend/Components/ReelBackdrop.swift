import SwiftUI

/// 작품의 장면이 화면 끝까지 번져 보이게 하는 바탕.
struct ReelBackdrop: View {
    let url: URL?
    @State private var image: UIImage?

    var body: some View {
        Color.black
            .overlay { if let image { Image(uiImage: image).resizable().interpolation(.high).scaledToFill().opacity(0.75).transition(.opacity) } }
            .clipped()
            .task(id: url) {
                guard let url, let made = await ImagePipeline.shared.backdrop(url) else { return }
                withAnimation(.easeOut(duration: 0.25)) { image = made }
            }
            .accessibilityHidden(true)
    }
}
