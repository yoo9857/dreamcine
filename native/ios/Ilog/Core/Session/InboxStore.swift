import Foundation
import Observation

/// 상단 알림 버튼의 배지. 알림과 메시지를 합쳐 "확인할 것이 있는가" 만 답한다.
@MainActor @Observable
final class InboxStore {
    private(set) var unreadNotifications = 0
    private(set) var unreadMessages = 0
    var total: Int { unreadNotifications + unreadMessages }

    private let api: APIClient
    init(api: APIClient) { self.api = api }

    /// 배지를 못 가져온 것은 사용자에게 알릴 일이 아니다. 다음 차례에 다시 시도한다.
    func refresh() async {
        async let messages = try? api.send(.unreadMessages).count
        async let notifications = try? api.send(.notifications(cursor: nil)).items.count { $0.readAt == nil }
        if let count = await messages { unreadMessages = count }
        if let count = await notifications { unreadNotifications = count }
    }

    func notificationsSeen() { unreadNotifications = 0 }
    func clear() { (unreadNotifications, unreadMessages) = (0, 0) }
}
