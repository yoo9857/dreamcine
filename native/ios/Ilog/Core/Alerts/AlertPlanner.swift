import Foundation

struct PlannedAlert: Equatable, Sendable {
    let id: String
    let topic: AlertTopic
    let title: String
    let body: String
    let link: String
    /// `nil` 이면 바로.
    var date: Date?
}

/// 마지막으로 무엇까지 알렸는지. 같은 소식을 두 번 알리지 않는다.
struct AlertMemory: Codable, Equatable, Sendable {
    var lastNotificationAt: Date?
    var lastTopID: String?
    var unreadMessages = 0
    var lastPromotionalAt: Date?
}

/// 새로 알아온 것에서 무엇을 알릴지 정하는 순수한 규칙.
enum AlertPlanner {
    struct News: Sendable {
        var notifications: [AppNotification] = []
        var unreadMessages = 0
        var popular: [FeedItem] = []
        var finished: Set<String> = []
    }

    /// 광고성 정보는 밤 9시부터 아침 8시까지 보내지 않는다.
    static let quietHours = (start: 21, end: 8)

    static func plan(_ news: News, settings: AlertSettings, memory: inout AlertMemory, audience: Audience, now: Date = .now, calendar: Calendar = .current) -> [PlannedAlert] {
        var alerts: [PlannedAlert] = []

        let unseen = news.notifications.filter { $0.readAt == nil && $0.createdAt > memory.lastNotificationAt ?? .distantPast }
        if let work = unseen.first(where: { $0.type == .newEpisode }), settings.wants(.newWork), let id = work.payload.episodeId {
            let count = unseen.count { $0.type == .newEpisode }
            alerts.append(PlannedAlert(id: "work-\(work.id)", topic: .newWork, title: "새 작품이 올라왔어요",
                                       body: count > 1 ? "팔로우한 크리에이터의 새 작품 \(count)편이 기다려요." : "팔로우한 크리에이터의 새 작품을 지금 볼 수 있어요.", link: count > 1 ? "ilog://inbox" : "ilog://watch/\(id)"))
        }
        let social = unseen.filter { [.newComment, .newFollower, .newLike].contains($0.type) }
        let messages = max(0, news.unreadMessages - memory.unreadMessages)
        if settings.wants(.social), !social.isEmpty || messages > 0 {
            alerts.append(PlannedAlert(id: "social", topic: .social, title: "새 소식이 있어요", body: summary(social, messages: messages), link: "ilog://inbox"))
        }
        if let newest = news.notifications.map(\.createdAt).max() { memory.lastNotificationAt = max(newest, memory.lastNotificationAt ?? .distantPast) }
        memory.unreadMessages = news.unreadMessages

        if let top = news.popular.first(where: { audience.allows($0.ageRating) }) {
            // 처음 알게 된 1위는 "바뀐 것" 이 아니다.
            let isNew = memory.lastTopID != nil && memory.lastTopID != top.id && !news.finished.contains(top.id)
            let rested = memory.lastPromotionalAt.map { now.timeIntervalSince($0) > 20 * 3600 } ?? true
            if isNew, rested, settings.wants(.popular) {
                alerts.append(PlannedAlert(id: "popular", topic: .popular, title: "(광고) 새로운 인기 1위", body: "\(top.creator.displayName)의 \(top.title). 지금 가장 많이 보는 작품이에요.\n\(optOut)",
                                           link: "ilog://watch/\(top.id)", date: outsideQuietHours(now, calendar: calendar)))
                memory.lastPromotionalAt = now
            }
            memory.lastTopID = top.id
        }
        return alerts
    }

    /// 100일마다의 보너스. 가입한 날로 정확히 셈할 수 있어 미리 예약해 둔다.
    static func nextBonus(joinedAt: Date, now: Date = .now, calendar: Calendar = .current) -> PlannedAlert? {
        let days = Int(now.timeIntervalSince(joinedAt) / 86_400)
        let next = (days / 100 + 1) * 100
        guard next <= TierPolicy.Activity.accountAgeDays.cap, let day = calendar.date(byAdding: .day, value: next, to: joinedAt),
              let date = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: day), date > now else { return nil }
        let points = next * TierPolicy.Activity.accountAgeDays.weight
        return PlannedAlert(id: "bonus", topic: .bonus, title: "(광고) 함께한 지 \(next)일이에요", body: "가입 보너스가 \(points.formatted(.number.locale(.korean)))점이 됐어요.\n\(optOut)", link: "ilog://bonus", date: date)
    }

    /// 출석은 하루가 지나면 이어 온 날이 끊긴다. 아직 안 했으면 오늘 저녁에, 했으면 내일 낮에 한 번 알린다.
    static func attendance(_ board: Attendance?, now: Date = .now, calendar: Calendar = .current) -> PlannedAlert? {
        guard let board, let first = board.points.first else { return nil }
        let evening = calendar.date(bySettingHour: 19, minute: 0, second: 0, of: now)
        let noon = calendar.date(byAdding: .day, value: 1, to: now).flatMap { calendar.date(bySettingHour: 12, minute: 0, second: 0, of: $0) }
        let isToday = !board.claimedToday && evening.map { $0 > now } ?? false
        // 오늘을 놓치면 내일은 첫날부터다.
        let continues = isToday || board.claimedToday
        let points = continues && board.points.indices.contains(board.streakDay) ? board.points[board.streakDay] : first
        guard let date = isToday ? evening : noon else { return nil }
        let streak = continues && board.streakDay > 0 && board.streakDay < board.points.count ? "\(board.streakDay)일째 이어 온 출석이 끊기지 않게, " : ""
        return PlannedAlert(id: "attendance", topic: .bonus, title: "(광고) 출석하고 \(points)P 받기", body: "\(streak)오늘의 룰렛도 한 번 돌려 보세요.\n\(optOut)", link: "ilog://bonus", date: date)
    }

    /// 보다 멈춘 작품은 다음 날 저녁에 한 번만 알린다.
    static func resume(_ entry: HistoryEntry?, now: Date = .now, calendar: Calendar = .current) -> PlannedAlert? {
        guard let entry, entry.isResumable, let tomorrow = calendar.date(byAdding: .day, value: 1, to: now),
              let date = calendar.date(bySettingHour: 19, minute: 30, second: 0, of: tomorrow) else { return nil }
        return PlannedAlert(id: "resume", topic: .resume, title: "이어서 볼까요?", body: "\(entry.title), \(Format.duration(max(0, entry.duration - entry.position))) 남았어요.", link: "ilog://watch/\(entry.episodeID)", date: date)
    }

    static func outsideQuietHours(_ date: Date, calendar: Calendar = .current) -> Date? {
        let hour = calendar.component(.hour, from: date)
        guard hour >= quietHours.start || hour < quietHours.end else { return nil }
        let day = hour >= quietHours.start ? calendar.date(byAdding: .day, value: 1, to: date) ?? date : date
        return calendar.date(bySettingHour: quietHours.end, minute: 30, second: 0, of: day)
    }

    private static let optOut = "수신 거부: 프로필 > 설정 > 알림"

    private static func summary(_ items: [AppNotification], messages: Int) -> String {
        let counts: [(String, Int)] = [("메시지", messages), ("댓글", items.count { $0.type == .newComment }), ("팔로워", items.count { $0.type == .newFollower }), ("좋아요", items.count { $0.type == .newLike })]
        return counts.filter { $0.1 > 0 }.map { "\($0.0) \($0.1)개" }.joined(separator: ", ") + "가 도착했어요."
    }
}
