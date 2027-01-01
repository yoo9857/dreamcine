import Foundation

/// ilog REST API 로 나가는 유일한 통로. 인증 쿠키, 재시도, 오류 해석을 여기서 끝낸다.
final class APIClient: Sendable {
    let origin: URL
    private let session: URLSession
    private let cookies: HTTPCookieStorage
    private let retry: RetryPolicy

    /// 로그인 상태로 보낸 요청이 401 을 받으면 흐른다. `SessionStore` 가 듣는다.
    let sessionExpirations: AsyncStream<Void>
    private let expiration: AsyncStream<Void>.Continuation

    /// 서버가 쓰는 두 이름. HTTPS 에서는 앞의 것이다. (apps/web/src/auth/types.ts)
    private static let sessionCookieNames = ["__Secure-authjs.session-token", "authjs.session-token"]

    init(origin: URL, configuration: URLSessionConfiguration = .ephemeral, retry: RetryPolicy = RetryPolicy()) {
        // ephemeral 이라 쿠키가 디스크에 평문으로 남지 않는다. 보관은 Keychain 이 맡는다.
        configuration.timeoutIntervalForRequest = 15
        configuration.timeoutIntervalForResource = 60
        configuration.httpCookieAcceptPolicy = .always
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.urlCache = nil
        self.origin = origin
        self.cookies = configuration.httpCookieStorage ?? HTTPCookieStorage()
        self.session = URLSession(configuration: configuration)
        self.retry = retry
        (sessionExpirations, expiration) = AsyncStream.makeStream(bufferingPolicy: .bufferingNewest(1))
    }

    func send<Response>(_ endpoint: Endpoint<Response>) async throws -> Response {
        let request = try endpoint.request(origin: origin)
        var attempt = 1
        while true {
            do {
                return try await perform(request)
            } catch {
                guard let failure = APIError.from(error) else { throw CancellationError() }
                guard let delay = retry.delay(after: failure, attempt: attempt, method: endpoint.method) else {
                    report(failure, request: request)
                    throw failure
                }
                attempt += 1
                try await Task.sleep(for: .seconds(delay))
            }
        }
    }

    private func perform<Response: Decodable>(_ request: URLRequest) async throws -> Response {
        let sentWithSession = sessionToken != nil
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.contract("HTTP 응답이 아님") }

        guard (200..<300).contains(http.statusCode) else {
            let fault = Self.fault(from: data, response: http)
            // 계정을 지우다 비밀번호를 틀린 것도 401 이다. 그것으로 로그아웃시키지 않는다.
            if http.statusCode == 401, fault.code != .authInvalidCredentials, sentWithSession { expiration.yield() }
            throw APIError.server(fault)
        }
        if let empty = NoContent() as? Response { return empty }
        return try JSONDecoder.ilog.decode(Response.self, from: data)
    }

    private func report(_ failure: APIError, request: URLRequest) {
        let path = request.url?.path() ?? ""
        switch failure {
        case .server(let fault):
            Log.network.error("\(request.httpMethod ?? "") \(path) → \(fault.status) \(fault.rawCode, privacy: .public) req=\(fault.requestID ?? "-", privacy: .public)")
        case .contract(let detail):
            Log.network.fault("응답 형식이 계약과 다름: \(path) \(detail, privacy: .public)")
        default:
            Log.network.notice("\(path) \(String(describing: failure), privacy: .public)")
        }
    }

    // MARK: 오류 본문

    private struct FaultBody: Decodable {
        struct Detail: Decodable {
            let code: String
            let message: String
            let fields: [String: String]?
            let requestId: String?
        }
        let error: Detail
    }

    static func fault(from data: Data, response: HTTPURLResponse) -> ServerFault {
        let retryAfter = response.value(forHTTPHeaderField: "Retry-After").flatMap(TimeInterval.init)
        if let detail = try? JSONDecoder().decode(FaultBody.self, from: data).error {
            return ServerFault(status: response.statusCode, rawCode: detail.code, message: detail.message,
                               fields: detail.fields ?? [:], requestID: detail.requestId, retryAfter: retryAfter)
        }
        // 프록시나 Auth.js 는 우리 오류 형식을 쓰지 않는다.
        let message = switch response.statusCode {
        case 401: "로그인이 필요합니다."
        case 404: "요청한 항목을 찾을 수 없습니다."
        case 429: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
        case 500...: "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요."
        default: "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요."
        }
        return ServerFault(status: response.statusCode, rawCode: "HTTP_\(response.statusCode)", message: message, retryAfter: retryAfter)
    }

    // MARK: 세션 쿠키

    var sessionToken: SessionToken? {
        let jar = cookies.cookies(for: origin) ?? []
        for name in Self.sessionCookieNames {
            if let cookie = jar.first(where: { $0.name == name && !$0.value.isEmpty }) {
                return SessionToken(name: name, value: cookie.value)
            }
        }
        return nil
    }

    /// 만료일은 붙이지 않는다. 연장과 폐기를 판단하는 쪽은 서버 DB 이고, 만료되면 401 이 온다.
    func install(_ token: SessionToken) {
        if let cookie = cookie(for: token) { cookies.setCookie(cookie) }
    }

    /// 웹 화면(스튜디오, 내 등급)을 열 때 같은 로그인으로 이어 준다.
    var sessionCookie: HTTPCookie? { sessionToken.flatMap(cookie(for:)) }

    private func cookie(for token: SessionToken) -> HTTPCookie? {
        guard let host = origin.host() else { return nil }
        var properties: [HTTPCookiePropertyKey: Any] = [.name: token.name, .value: token.value, .domain: host, .path: "/"]
        if origin.scheme == "https" { properties[.secure] = "TRUE" }
        return HTTPCookie(properties: properties)
    }

    /// 연령 확인 쿠키도 사람에게 딸린 것이므로 함께 지운다.
    func clearCookies() {
        cookies.cookies?.forEach(cookies.deleteCookie)
    }
}

extension JSONDecoder {
    static let ilog: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let text = try container.decode(String.self)
            if let date = try? Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) { return date }
            if let date = try? Date(text, strategy: .iso8601) { return date }
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "ISO 8601 날짜가 아님")
        }
        return decoder
    }()
}
