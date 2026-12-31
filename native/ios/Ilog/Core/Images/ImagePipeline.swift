import ImageIO
import UIKit

/// 원본을 그대로 메모리에 올리지 않고 화면에 보일 크기로 줄여 해석한다.
/// 1280×720 썸네일 하나가 약 3.7MB 라 목록에서는 이 차이가 스크롤 끊김을 가른다.
final class ImagePipeline: Sendable {
    static let shared = ImagePipeline()

    private let memory = MemoryCache()
    let backdrops = MemoryCache()
    private let loads = LoadTable()
    private let session: URLSession

    init(configuration: URLSessionConfiguration = .default) {
        // 서버가 썸네일에 immutable 을 붙이므로 디스크 캐시를 그대로 믿는다.
        configuration.urlCache = URLCache(memoryCapacity: 8 << 20, diskCapacity: 256 << 20)
        configuration.requestCachePolicy = .returnCacheDataElseLoad
        configuration.timeoutIntervalForRequest = 20
        configuration.httpMaximumConnectionsPerHost = 6
        configuration.httpShouldSetCookies = false
        session = URLSession(configuration: configuration)
    }

    /// 이미 해석해 둔 그림은 기다리지 않고 준다. 되돌아왔을 때 깜빡이지 않는다.
    func cached(_ url: URL, maxPixel: Int) -> UIImage? { memory[Self.key(url, maxPixel)] }

    func image(_ url: URL, maxPixel: Int) async throws -> UIImage {
        let key = Self.key(url, maxPixel)
        if let hit = memory[key] { return hit }
        // 같은 그림을 여러 칸이 동시에 원하면 한 번만 받는다.
        return try await loads.value(for: key) { [session, memory] in
            let (data, response) = try await session.data(from: url)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
            guard let image = Self.decode(data, maxPixel: maxPixel) else { throw URLError(.cannotDecodeContentData) }
            memory[key] = image
            return image
        }
    }

    /// 그림의 분위기를 배경에 번지게 할 때 쓰는 대표색. 글자가 읽히도록 어둡게 누른다.
    func ambient(_ url: URL) async -> AmbientColor? {
        guard let image = try? await image(url, maxPixel: 256).cgImage else { return nil }
        return AmbientColor(image)
    }

    private static func key(_ url: URL, _ maxPixel: Int) -> String { "\(maxPixel)|\(url.absoluteString)" }

    static func decode(_ data: Data, maxPixel: Int) -> UIImage? {
        let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary)
        guard let source else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixel,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary).map { UIImage(cgImage: $0) }
    }
}

/// `NSCache` 는 스레드 안전하다고 문서화돼 있고 메모리 경고 때 스스로 비운다.
final class MemoryCache: @unchecked Sendable {
    private let cache = NSCache<NSString, UIImage>()
    init() { cache.totalCostLimit = 96 << 20 }

    subscript(key: String) -> UIImage? {
        get { cache.object(forKey: key as NSString) }
        set {
            guard let newValue, let bitmap = newValue.cgImage else { return }
            cache.setObject(newValue, forKey: key as NSString, cost: bitmap.bytesPerRow * bitmap.height)
        }
    }
}

private actor LoadTable {
    private var running: [String: Task<UIImage, any Error>] = [:]

    func value(for key: String, _ work: @escaping @Sendable () async throws -> UIImage) async throws -> UIImage {
        if let task = running[key] { return try await task.value }
        let task = Task.detached(priority: .userInitiated, operation: work)
        running[key] = task
        defer { running[key] = nil }
        return try await task.value
    }
}
