import Foundation

/// 읽기 요청만 다시 보낸다. 쓰기는 서버가 이미 처리했을 수 있어 자동으로 반복하지 않는다.
struct RetryPolicy: Sendable {
    var maxAttempts = 3
    var baseDelay: TimeInterval = 0.4
    /// 이보다 오래 기다리라고 하면 사용자에게 알리는 편이 낫다.
    var maxDelay: TimeInterval = 4

    func delay(after error: APIError, attempt: Int, method: HTTPMethod, jitter: Double = .random(in: 0.8...1.2)) -> TimeInterval? {
        guard method == .get, attempt < maxAttempts, error.isTransient, error != .offline else { return nil }
        if case .server(let fault) = error, let wait = fault.retryAfter {
            return wait <= maxDelay ? wait : nil
        }
        // 429 인데 기다릴 시간을 안 알려주면 재시도가 상황을 악화시킨다.
        if case .server(let fault) = error, fault.status == 429 { return nil }
        return min(maxDelay, baseDelay * pow(2, Double(attempt - 1))) * jitter
    }
}
