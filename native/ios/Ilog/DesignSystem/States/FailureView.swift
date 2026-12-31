import SwiftUI

/// 실패를 말하고 다음 행동을 준다. 인터넷이 돌아오면 누르지 않아도 다시 시도한다.
struct FailureView: View {
    let error: APIError
    let retry: () async -> Void
    @Environment(Connectivity.self) private var connectivity: Connectivity?

    var body: some View {
        ContentUnavailableView {
            Label(error == .offline ? "연결이 끊겼어요" : "불러오지 못했어요", systemImage: error == .offline ? "wifi.slash" : "exclamationmark.triangle")
        } description: {
            Text(error.userMessage)
        } actions: {
            AsyncButton("다시 시도", action: retry).buttonStyle(.quiet)
        }
        .onChange(of: connectivity?.isOnline) { _, isOnline in
            if isOnline == true { Task { await retry() } }
        }
    }
}
