import CoreImage
import UIKit

extension ImagePipeline {
    /// 가로 작품의 위아래를 채우는 흐린 그림. 작은 그림을 한 번만 흐려 두고 늘려 쓰므로 넘기는 동안 GPU 가 쉬게 된다.
    func backdrop(_ url: URL) async -> UIImage? {
        if let hit = backdrops[url.absoluteString] { return hit }
        guard let source = try? await image(url, maxPixel: 256).cgImage else { return nil }
        let input = CIImage(cgImage: source)
        let small = input.transformed(by: CGAffineTransform(scaleX: 0.25, y: 0.25))
        let blurred = small.clampedToExtent().applyingGaussianBlur(sigma: 5).cropped(to: small.extent)
        guard let output = Self.context.createCGImage(blurred, from: blurred.extent) else { return nil }
        let image = UIImage(cgImage: output)
        backdrops[url.absoluteString] = image
        return image
    }

    private static let context = CIContext(options: [.cacheIntermediates: false])
}
