import Foundation
import Network

/// 테스트 프로세스 안에서 도는 작은 HTTP 서버. 회원 전용 화면을 운영 데이터를 건드리지 않고 확인한다.
/// 응답 모양은 packages/core 의 스키마를 따른다. 모델이 어긋나면 `ContractTests` 가 먼저 알려 준다.
final class MockServer: @unchecked Sendable {
    struct Request { let method: String; let path: String; let query: String; let cookie: String; let body: String }
    typealias Handler = @Sendable (Request) -> (status: Int, json: String, headers: [String: String])

    private let listener: NWListener
    private let queue = DispatchQueue(label: "mock-server")
    private let handler: Handler

    init(handler: @escaping Handler) throws {
        self.handler = handler
        listener = try NWListener(using: .tcp, on: .any)
    }

    func start() async throws -> String {
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: queue)
            receive(connection, Data())
        }
        listener.start(queue: queue)
        for _ in 0..<200 where listener.port == nil || listener.port?.rawValue == 0 { try await Task.sleep(for: .milliseconds(10)) }
        guard let port = listener.port, port.rawValue != 0 else { throw URLError(.cannotConnectToHost) }
        return "http://127.0.0.1:\(port.rawValue)"
    }

    func stop() { listener.cancel() }

    private func receive(_ connection: NWConnection, _ buffer: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65_536) { [weak self] data, _, isComplete, error in
            guard let self, error == nil else { connection.cancel(); return }
            var buffer = buffer
            buffer.append(data ?? Data())
            if let request = Self.parse(buffer) { respond(to: request, on: connection) } else if isComplete { connection.cancel() } else { receive(connection, buffer) }
        }
    }

    private static func parse(_ data: Data) -> Request? {
        guard let split = data.range(of: Data("\r\n\r\n".utf8)) else { return nil }
        let lines = String(decoding: data[..<split.lowerBound], as: UTF8.self).components(separatedBy: "\r\n")
        let length = lines.first { $0.lowercased().hasPrefix("content-length:") }.flatMap { Int($0.split(separator: ":")[1].trimmingCharacters(in: .whitespaces)) } ?? 0
        let body = data[split.upperBound...]
        guard body.count >= length else { return nil }
        let cookie = lines.first { $0.lowercased().hasPrefix("cookie:") } ?? ""
        let start = lines[0].split(separator: " ")
        let target = start[1].split(separator: "?", maxSplits: 1)
        return Request(method: String(start[0]), path: String(target[0]), query: target.count > 1 ? String(target[1]) : "", cookie: cookie, body: String(decoding: body, as: UTF8.self))
    }

    private func respond(to request: Request, on connection: NWConnection) {
        let reply = handler(request)
        let isPage = reply.json.hasPrefix("<")
        var head = "HTTP/1.1 \(reply.status) OK\r\nContent-Type: \(isPage ? "text/html" : "application/json"); charset=utf-8\r\nContent-Length: \(reply.json.utf8.count)\r\nConnection: close\r\n"
        for (name, value) in reply.headers { head += "\(name): \(value)\r\n" }
        connection.send(content: Data((head + "\r\n" + reply.json).utf8), completion: .contentProcessed { _ in connection.cancel() })
    }
}
