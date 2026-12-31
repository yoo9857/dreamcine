import Foundation
import Observation

@MainActor @Observable
final class Router {
    enum Sheet: Identifiable, Hashable {
        case signIn
        case membership
        case report(ReportTarget)
        case comments(episodeID: String)
        var id: Self { self }
    }

    struct Notice: Equatable { let id = UUID(); let text: String; let isError: Bool }

    var tab: AppTab = .home
    var paths: [AppTab: [Route]] = [:]
    var sheet: Sheet?
    private(set) var notice: Notice?

    /// 알림과 링크가 가리키는 곳. 탭이면 탭을 바꾸고, 화면이면 지금 탭 위에 연다.
    func open(_ url: URL) {
        if url.scheme == "ilog", url.host() == "bonus" { tab = .bonus; return }
        if let route = Route(url: url) { open(route) }
    }

    func open(_ route: Route) { paths[tab, default: []].append(route) }

    /// 뒤로 갔을 때 이미 끝난 화면(메시지 작성)으로 돌아가지 않게 한다.
    func replaceTop(with route: Route) {
        if paths[tab]?.isEmpty == false { paths[tab]?.removeLast() }
        open(route)
    }

    func popToRoot() { paths[tab] = [] }

    func say(_ text: String, isError: Bool = false) { notice = Notice(text: text, isError: isError) }

    func say(_ error: any Error) {
        if let failure = APIError.from(error) { say(failure.userMessage, isError: true) }
    }

    func dismissNotice(_ id: UUID) { if notice?.id == id { notice = nil } }
}
