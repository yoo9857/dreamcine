import Foundation

/// 서버가 `{ "error": { code, message, fields, requestId } }` 로 돌려준 실패.
struct ServerFault: Equatable, Sendable {
    let status: Int
    /// 받은 그대로의 코드. 기록에만 쓴다.
    let rawCode: String
    let message: String
    var fields: [String: String] = [:]
    var requestID: String?
    var retryAfter: TimeInterval?

    var code: ErrorCode { ErrorCode(rawValue: rawCode) ?? .unknown }
}

/// 네트워크 계층이 밖으로 내보내는 유일한 오류. 화면은 `URLError` 를 알 필요가 없다.
/// 취소는 실패가 아니므로 여기 넣지 않고 `CancellationError` 로 그대로 흘린다.
enum APIError: Error, Equatable, Sendable {
    case offline
    case timedOut
    case transport(code: Int)
    case server(ServerFault)
    case contract(String)

    var code: ErrorCode? {
        if case .server(let fault) = self { fault.code } else { nil }
    }

    var fields: [String: String] {
        if case .server(let fault) = self { fault.fields } else { [:] }
    }

    /// 같은 요청을 다시 보내면 나아질 수 있는가.
    var isTransient: Bool {
        switch self {
        case .offline, .timedOut, .transport: true
        case .server(let fault): fault.status == 429 || fault.status >= 500
        case .contract: false
        }
    }

    var isSessionInvalid: Bool {
        if case .server(let fault) = self { fault.status == 401 } else { false }
    }

    /// 무엇이 잘못됐고 다음에 무엇을 하면 되는지 말한다. (08_UIUX_SPEC §10)
    var userMessage: String {
        switch self {
        case .offline: "인터넷에 연결되어 있지 않아요. 연결을 확인하고 다시 시도해 주세요."
        case .timedOut: "응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요."
        case .transport: "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요."
        case .contract: "정보를 읽지 못했어요. 앱을 최신 버전으로 업데이트해 주세요."
        case .server(let fault): fault.message
        }
    }

    /// `nil` 이면 취소된 것이므로 화면에 아무것도 알리지 않는다.
    static func from(_ error: any Error) -> APIError? {
        switch error {
        case let error as APIError: return error
        case is CancellationError: return nil
        case let error as URLError:
            switch error.code {
            case .cancelled: return nil
            case .notConnectedToInternet, .dataNotAllowed, .internationalRoamingOff: return .offline
            case .timedOut: return .timedOut
            default: return .transport(code: error.errorCode)
            }
        case let error as DecodingError: return .contract(error.path)
        default: return .transport(code: (error as NSError).code)
        }
    }
}

extension DecodingError {
    var path: String {
        let context: Context? = switch self {
        case .typeMismatch(_, let context), .valueNotFound(_, let context),
             .keyNotFound(_, let context), .dataCorrupted(let context): context
        @unknown default: nil
        }
        let keys = context?.codingPath.map(\.stringValue).joined(separator: ".") ?? ""
        if case .keyNotFound(let key, _) = self { return "\(keys).\(key.stringValue) 없음" }
        return keys
    }
}
