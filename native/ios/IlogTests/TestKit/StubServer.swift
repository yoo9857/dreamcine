import Foundation
@testable import Ilog

/// 테스트마다 다른 호스트를 써서 병렬로 돌아도 서로의 응답을 가로채지 않는다.
final class StubServer: Sendable {
    struct Reply: Sendable {
        var status = 200
        var body = Data()
        var headers: [String: String] = [:]
        var failure: URLError.Code?

        static func json(_ text: String, status: Int = 200, headers: [String: String] = [:]) -> Reply {
            Reply(status: status, body: Data(text.utf8), headers: headers.merging(["Content-Type": "application/json"]) { a, _ in a })
        }
        static func fault(_ status: Int, _ code: String, headers: [String: String] = [:]) -> Reply {
            json(#"{"error":{"code":"\#(code)","message":"안내","fields":null,"requestId":"req-1"}}"#, status: status, headers: headers)
        }
        static func fail(_ code: URLError.Code) -> Reply { Reply(failure: code) }
    }

    let origin = URL(string: "https://\(UUID().uuidString.lowercased()).test")!

    init(_ handler: @escaping @Sendable (Request) -> Reply) { StubProtocol.register(host: origin.host()!, handler) }

    struct Request: Sendable {
        let method: String
        let path: String
        let query: String
        let headers: [String: String]
        let body: String
    }

    var requests: [Request] { StubProtocol.log(for: origin.host()!) }

    func client(retry: RetryPolicy = RetryPolicy(baseDelay: 0.001)) -> APIClient {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StubProtocol.self]
        StubProtocol.keepCookies(of: origin.host()!, in: configuration.httpCookieStorage)
        return APIClient(origin: origin, configuration: configuration, retry: retry)
    }
}

final class StubProtocol: URLProtocol, @unchecked Sendable {
    private struct Entry { let handler: @Sendable (StubServer.Request) -> StubServer.Reply; var log: [StubServer.Request] = []; var cookies: HTTPCookieStorage? }
    private static let lock = NSLock()
    nonisolated(unsafe) private static var entries: [String: Entry] = [:]

    static func register(host: String, _ handler: @escaping @Sendable (StubServer.Request) -> StubServer.Reply) {
        lock.withLock { entries[host] = Entry(handler: handler) }
    }
    static func keepCookies(of host: String, in storage: HTTPCookieStorage?) { lock.withLock { entries[host]?.cookies = storage } }
    static func log(for host: String) -> [StubServer.Request] { lock.withLock { entries[host]?.log ?? [] } }

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        guard let url = request.url, let host = url.host() else { return }
        let seen = StubServer.Request(method: request.httpMethod ?? "", path: url.path(percentEncoded: true), query: url.query() ?? "",
                                      headers: request.allHTTPHeaderFields ?? [:], body: Self.body(of: request))
        let handler = Self.lock.withLock {
            Self.entries[host]?.log.append(seen)
            return Self.entries[host]?.handler
        }
        guard let reply = handler?(seen) else { return }
        if let code = reply.failure { client?.urlProtocol(self, didFailWithError: URLError(code)); return }
        let response = HTTPURLResponse(url: url, statusCode: reply.status, httpVersion: "HTTP/2", headerFields: reply.headers)!
        // 진짜 HTTP 로더가 하는 쿠키 저장을 가짜 로더는 하지 않으므로 대신 한다.
        let storage = Self.lock.withLock { Self.entries[host]?.cookies }
        HTTPCookie.cookies(withResponseHeaderFields: reply.headers, for: url).forEach { storage?.setCookie($0) }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: reply.body)
        client?.urlProtocolDidFinishLoading(self)
    }

    private static func body(of request: URLRequest) -> String {
        guard let stream = request.httpBodyStream else { return String(decoding: request.httpBody ?? Data(), as: UTF8.self) }
        stream.open(); defer { stream.close() }
        var data = Data(); var buffer = [UInt8](repeating: 0, count: 4096)
        while case let count = stream.read(&buffer, maxLength: buffer.count), count > 0 { data.append(contentsOf: buffer[..<count]) }
        return String(decoding: data, as: UTF8.self)
    }
}
