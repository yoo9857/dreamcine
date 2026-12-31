import SwiftUI

/// 재생을 가로막는 것(연령 확인, 실패)을 영상 자리에서 풀어 준다.
struct PlayerGate: View {
    let player: PlayerModel
    let title: String
    @Environment(\.api) private var api
    @Environment(Router.self) private var router

    var body: some View {
        switch player.phase {
        case .idle, .loading, .ready: EmptyView()
        case .needsAgeConfirmation:
            panel(symbol: "exclamationmark.shield", text: "연령 확인이 필요한 영상이에요.\n등급에 맞는 나이인지 확인해 주세요.") {
                AsyncButton("확인하고 보기", action: confirmAge)
            }
        case .failed(let message, let canRetry):
            panel(symbol: "exclamationmark.triangle", text: message) {
                if canRetry { AsyncButton("다시 시도") { await player.retry(title: title) } }
            }
        }
    }

    private func panel(symbol: String, text: String, @ViewBuilder action: () -> some View) -> some View {
        VStack(spacing: 12) {
            Image(systemName: symbol).font(.title).foregroundStyle(Theme.secondary)
            Text(text).font(.subheadline).multilineTextAlignment(.center).foregroundStyle(Theme.text)
            action().buttonStyle(.quiet)
        }
        .padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(.black.opacity(0.7))
    }

    private func confirmAge() async {
        do {
            _ = try await api.send(.confirmAge(player.episodeID))
            await player.load(title: title)
            if player.phase == .needsAgeConfirmation { router.say("이 계정으로는 볼 수 없는 등급이에요.", isError: true) }
        } catch let error as APIError where error.isSessionInvalid {
            router.sheet = .signIn
        } catch {
            router.say(error)
        }
    }
}
