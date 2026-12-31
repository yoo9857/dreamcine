import CoreGraphics

struct AmbientColor: Hashable, Sendable {
    let red: Double
    let green: Double
    let blue: Double

    init?(_ image: CGImage) {
        var pixel = [UInt8](repeating: 0, count: 4)
        let context = CGContext(data: &pixel, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        guard let context else { return nil }
        context.interpolationQuality = .medium
        context.draw(image, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        self.init(red: Double(pixel[0]) / 255, green: Double(pixel[1]) / 255, blue: Double(pixel[2]) / 255)
    }

    /// 평균색은 탁하므로 채도를 올리고, 가장 밝은 채널을 0.34 로 맞춘다.
    init(red: Double, green: Double, blue: Double) {
        let mean = (red + green + blue) / 3
        let vivid = [red, green, blue].map { max(0, mean + ($0 - mean) * 1.8) }
        let scale = 0.34 / max(vivid.max() ?? 0, 0.34)
        (self.red, self.green, self.blue) = (vivid[0] * scale, vivid[1] * scale, vivid[2] * scale)
    }
}
