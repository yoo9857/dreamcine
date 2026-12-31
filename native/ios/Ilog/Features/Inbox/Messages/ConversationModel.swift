import Foundation
import Observation

@MainActor @Observable
final class ConversationModel {
    enum Phase: Equatable { case loading, loaded, failed(APIError) }

    private(set) var phase: Phase = .loading
    private(set) var detail: ConversationDetail?
    /// 오래된 것부터.
    private(set) var messages: [DirectMessage] = []
    private(set) var isLoadingOlder = false
    private var olderCursor: String?

    private let id: String
    private let api: APIClient

    /// 서버가 권하는 확인 주기. (LIMITS.DM_THREAD_POLL_SEC)
    static let pollInterval = 4.0

    init(id: String, api: APIClient) {
        self.id = id
        self.api = api
    }

    func load() async {
        do {
            async let head = api.send(.conversation(id))
            async let page = api.send(.messages(id))
            let (detail, first) = try await (head, page)
            self.detail = detail
            olderCursor = first.nextCursor
            merge(first.items)
            phase = .loaded
            await markRead()
        } catch {
            if let failure = APIError.from(error), messages.isEmpty { phase = .failed(failure) }
        }
    }

    /// 화면이 열려 있는 동안 새 글만 묻는다. 화면을 떠나면 취소되고, 실패하면 간격을 벌린다.
    func poll() async {
        var wait = Self.pollInterval
        while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(wait))
            guard !Task.isCancelled, phase == .loaded else { continue }
            do {
                let page = try await api.send(.messages(id, after: messages.last?.id))
                wait = Self.pollInterval
                guard !page.items.isEmpty else { continue }
                merge(page.items)
                await markRead()
            } catch {
                wait = min(60, wait * 2)
            }
        }
    }

    func loadOlder() async {
        guard let cursor = olderCursor, !isLoadingOlder else { return }
        isLoadingOlder = true
        defer { isLoadingOlder = false }
        guard let page = try? await api.send(.messages(id, cursor: cursor)) else { return }
        olderCursor = page.nextCursor
        merge(page.items)
    }

    func send(_ text: String) async throws { merge([try await api.send(.sendMessage(text, to: id))]) }

    private func markRead() async { _ = try? await api.send(.markConversationRead(id)) }

    /// 보낸 글과 새로 묻기가 겹쳐도 같은 글이 두 번 보이지 않는다.
    private func merge(_ incoming: [DirectMessage]) {
        let known = Set(messages.map(\.id))
        messages = (messages + incoming.filter { !known.contains($0.id) }).sorted { ($0.createdAt, $0.id) < ($1.createdAt, $1.id) }
    }
}
