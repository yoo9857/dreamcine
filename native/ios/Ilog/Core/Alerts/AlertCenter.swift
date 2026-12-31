import BackgroundTasks
import Foundation
import Observation
import UserNotifications

/// iOS 알림의 허락, 예약, 눌렀을 때의 이동을 맡는다. 무엇을 알릴지는 `AlertPlanner` 가 정한다.
@MainActor @Observable
final class AlertCenter: NSObject {
    enum Permission: Equatable { case unknown, notAsked, allowed, denied }

    static let refreshTask = "kr.signpost.ilog.refresh"
    /// iOS 가 실제로 깨워 주는 때는 사용 습관에 따라 다르다. 이보다 잦지는 않다.
    private static let refreshInterval: TimeInterval = 3 * 3600

    private(set) var permission: Permission = .unknown
    private(set) var settings: AlertSettings
    /// 알림을 눌러 열어야 할 주소. 화면이 받아 처리하고 비운다.
    var openedLink: URL?

    @ObservationIgnored private var memory: AlertMemory
    @ObservationIgnored private let center = UNUserNotificationCenter.current()
    @ObservationIgnored private let defaults: UserDefaults
    private static let settingsKey = "ilog.alertSettings"
    private static let memoryKey = "ilog.alertMemory"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        settings = Self.read(Self.settingsKey, defaults) ?? AlertSettings()
        memory = Self.read(Self.memoryKey, defaults) ?? AlertMemory()
        super.init()
        center.delegate = self
    }

    // MARK: 동의

    func refreshPermission() async {
        permission = switch await center.notificationSettings().authorizationStatus {
        case .notDetermined: .notAsked
        case .denied: .denied
        default: .allowed
        }
    }

    /// iOS 의 허락 창은 평생 한 번뿐이라, 무엇을 받을지 먼저 고른 뒤에만 띄운다.
    func askPermission() async -> Bool {
        let granted = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        await refreshPermission()
        return granted
    }

    func set(_ topic: AlertTopic, _ isOn: Bool, now: Date = .now) {
        let before = settings.allowsPromotional
        if isOn { settings.topics.insert(topic) } else { settings.topics.remove(topic) }
        if settings.allowsPromotional != before { settings.promotionalDecidedAt = now }
        write(settings, Self.settingsKey)
        if !isOn { center.removePendingNotificationRequests(withIdentifiers: [topic.rawValue]) }
    }

    // MARK: 알리기

    func deliver(_ news: AlertPlanner.News, audience: Audience) async {
        let alerts = AlertPlanner.plan(news, settings: settings, memory: &memory, audience: audience)
        write(memory, Self.memoryKey)
        for alert in alerts { await schedule(alert) }
    }

    /// 앱을 보는 동안 이미 본 소식은 나중에 다시 알리지 않는다.
    func markSeen(_ news: AlertPlanner.News, audience: Audience) {
        _ = AlertPlanner.plan(news, settings: AlertSettings(), memory: &memory, audience: audience)
        write(memory, Self.memoryKey)
    }

    /// 앱을 떠날 때마다 날짜가 정해진 알림을 새로 맞춘다.
    /// 보너스 소식은 가장 가까운 것 하나만 둔다. 하루에 두 번 울리지 않는다.
    func plan(joinedAt: Date?, attendance: Attendance?, unfinished: HistoryEntry?) async {
        let bonuses = [joinedAt.flatMap { AlertPlanner.nextBonus(joinedAt: $0) }, AlertPlanner.attendance(attendance)].compactMap { $0 }
        await replace(.bonus, with: settings.wants(.bonus) ? bonuses.min { $0.date ?? .distantFuture < $1.date ?? .distantFuture } : nil)
        await replace(.resume, with: settings.wants(.resume) ? AlertPlanner.resume(unfinished) : nil)
    }

    func clearBadge() { center.setBadgeCount(0) }

    private func replace(_ topic: AlertTopic, with alert: PlannedAlert?) async {
        center.removePendingNotificationRequests(withIdentifiers: [topic.rawValue])
        if let alert { await schedule(alert) }
    }

    private func schedule(_ alert: PlannedAlert) async {
        let content = UNMutableNotificationContent()
        content.title = alert.title
        content.body = alert.body
        content.sound = alert.topic.isPromotional ? nil : .default
        content.threadIdentifier = alert.topic.rawValue
        content.interruptionLevel = alert.topic.isPromotional ? .passive : .active
        content.userInfo = ["link": alert.link]
        let trigger = alert.date.map { UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: $0), repeats: false) }
        do {
            try await center.add(UNNotificationRequest(identifier: alert.topic.rawValue, content: content, trigger: trigger))
        } catch {
            Log.session.error("알림 예약 실패: \(alert.topic.rawValue, privacy: .public)")
        }
    }

    // MARK: 뒤에서 확인하기

    func requestBackgroundRefresh() {
        guard permission == .allowed, !settings.topics.isEmpty else { return }
        let request = BGAppRefreshTaskRequest(identifier: Self.refreshTask)
        request.earliestBeginDate = .now.addingTimeInterval(Self.refreshInterval)
        do { try BGTaskScheduler.shared.submit(request) } catch { Log.session.notice("뒤에서 확인하기를 예약하지 못함") }
    }

    // MARK: 저장

    private static func read<T: Decodable>(_ key: String, _ defaults: UserDefaults) -> T? {
        defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    }

    private func write(_ value: some Encodable, _ key: String) { defaults.set(try? JSONEncoder().encode(value), forKey: key) }
}

extension AlertCenter: UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let link = (response.notification.request.content.userInfo["link"] as? String).flatMap(URL.init)
        await MainActor.run { openedLink = link }
    }

    /// 앱을 보고 있을 때는 소리 없이 위에만 띄운다.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .list] }
}
