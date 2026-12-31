import SwiftUI

/// 칸의 크기를 재서 그만큼만 해석하는 그림. 칸 크기는 부모가 정하므로 로딩 중에도 화면이 밀리지 않는다.
struct RemoteImage: View {
    let url: URL?
    var symbol = "film"

    @Environment(\.displayScale) private var scale
    @State private var image: UIImage?
    @State private var maxPixel = 0

    private struct Request: Equatable { let url: URL?; let maxPixel: Int }

    var body: some View {
        Theme.overlay
            .overlay {
                if let image = image ?? instant {
                    Image(uiImage: image).resizable().scaledToFill()
                } else {
                    Image(systemName: symbol).font(.title2).foregroundStyle(Theme.muted.opacity(0.5))
                }
            }
            .clipped()
            .onGeometryChange(for: CGFloat.self) { max($0.size.width, $0.size.height) } action: { side in
                // 256 단위로 올려 회전이나 미세한 크기 차이로 다시 받지 않게 한다.
                maxPixel = Int((side * scale / 256).rounded(.up)) * 256
            }
            .task(id: Request(url: url, maxPixel: maxPixel)) {
                guard let url, maxPixel > 0 else { return }
                let loaded = try? await ImagePipeline.shared.image(url, maxPixel: maxPixel)
                guard !Task.isCancelled, let loaded else { return }
                withAnimation(.easeOut(duration: 0.15)) { image = loaded }
            }
            .onChange(of: url) { image = nil }
            .accessibilityHidden(true)
    }

    private var instant: UIImage? {
        guard let url, maxPixel > 0 else { return nil }
        return ImagePipeline.shared.cached(url, maxPixel: maxPixel)
    }
}
