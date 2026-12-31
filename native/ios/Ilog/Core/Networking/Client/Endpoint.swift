import Foundation

enum HTTPMethod: String, Sendable {
    case get = "GET", post = "POST", put = "PUT", patch = "PATCH", delete = "DELETE"
}

enum RequestBody: Sendable {
    case json(any Encodable & Sendable)
    case form([String: String])
}

/// 요청 하나의 완전한 설명. 응답 타입까지 묶여 있어 호출부에서 형식을 틀릴 수 없다.
struct Endpoint<Response: Decodable & Sendable>: Sendable {
    var method: HTTPMethod = .get
    /// 조각마다 따로 인코딩한다. 태그에 `/` 나 한글이 있어도 경로가 깨지지 않는다.
    let path: [String]
    var query: [URLQueryItem] = []
    var body: RequestBody?
    var headers: [String: String] = [:]

    func request(origin: URL) throws -> URLRequest {
        var url = origin.appending(component: "api")
        for segment in path { url.append(component: segment) }
        if !query.isEmpty { url.append(queryItems: query) }

        var request = URLRequest(url: url)
        request.httpMethod = method.rawValue
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if method != .get {
            // 서버는 상태를 바꾸는 요청에 자기 Origin 을 요구한다. (07_AUTH_SECURITY §7)
            request.setValue(origin.absoluteString, forHTTPHeaderField: "Origin")
        }
        switch body {
        case .json(let value):
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(value)
        case .form(let fields):
            request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
            request.httpBody = Data(Self.formEncode(fields).utf8)
        case nil: break
        }
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        return request
    }

    /// `URLComponents` 는 `+` 를 그대로 두어 비밀번호가 바뀐다. 영숫자 외에는 모두 인코딩한다.
    static func formEncode(_ fields: [String: String]) -> String {
        let allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        return fields.sorted { $0.key < $1.key }
            .map { key, value in
                [key, value].map { $0.addingPercentEncoding(withAllowedCharacters: allowed) ?? "" }.joined(separator: "=")
            }
            .joined(separator: "&")
    }
}

/// 본문이 없거나 쓰지 않는 응답.
struct NoContent: Decodable, Sendable {}
