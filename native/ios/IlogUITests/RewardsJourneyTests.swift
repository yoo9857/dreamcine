import StoreKitTest
import XCTest

/// 포인트를 모아 회차를 열고, VIP 를 사서 모두 여는 길.
@MainActor
final class RewardsJourneyTests: XCTestCase {
    private var server: MockServer!
    private var store: SKTestSession!

    override func tearDown() async throws { server?.stop() }

    private func launch(freeEpisodes: Int, fakesAds: Bool = true) async throws -> XCUIApplication {
        continueAfterFailure = false
        // 시뮬레이터가 Xcode 보다 낮은 버전이면 시험용 결제 대신 진짜 App Store 로그인 창이 뜬다.
        try XCTSkipUnless(ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 3, patchVersion: 0)), "iOS 27.3 이상의 시뮬레이터에서 실행")
        let file = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent().appending(path: "Config/Vip.storekit")
        store = try SKTestSession(contentsOf: file)
        store.resetToDefaultState()
        store.clearTransactions()
        store.disableDialogs = true
        let world = RewardsWorld(freeEpisodes: freeEpisodes)
        server = try MockServer(handler: world.respond)
        let app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult"]
        app.launchEnvironment = ["ILOG_ORIGIN": try await server.start()]
        if fakesAds { app.launchEnvironment["ILOG_FAKE_ADS"] = "1" }
        app.launch()
        app.signInAsTester()
        return app
    }

    private func see(_ app: XCUIApplication, _ text: String, _ timeout: TimeInterval = 12) {
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: timeout), text)
    }

    private func reach(_ app: XCUIApplication, _ element: XCUIElement) {
        for _ in 0..<6 where !element.exists || element.frame.maxY > app.frame.height - 110 { app.swipeUp(velocity: .slow) }
    }

    func testCollectPointsThenOpenAnEpisode() async throws {
        let app = try await launch(freeEpisodes: 0)
        app.tabBars.buttons["보너스"].tap()
        XCTAssertTrue(app.buttons["claim-attendance"].waitForExistence(timeout: 10))
        keepShot("60-bonus")
        app.buttons["claim-attendance"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["attendance-done"].waitForExistence(timeout: 10))
        see(app, "20포인트")
        keepShot("60-attended")
        app.buttons["open-roulette"].tap()
        let spin = app.buttons["spin-roulette"]
        XCTAssertTrue(spin.waitForExistence(timeout: 10))
        keepShot("61-roulette")
        spin.tap()
        see(app, "30P 당첨")
        keepShot("61-roulette-won")
        app.buttons["close-roulette"].tap()
        see(app, "50포인트")
        app.buttons["point-history"].tap()
        see(app, "작품 1 열기")
        keepShot("62-history")
        app.navigationBars.buttons.firstMatch.tap()
        let ad = app.buttons["watch-ad"]
        reach(app, ad)
        ad.tap()
        see(app, "오늘 1/10번")
        see(app, "지금 1편을 열 수 있어요")
        keepShot("62-ads")
        app.buttons["tier-guide"].tap()
        see(app, "점수 쌓는 방법")
        keepShot("62-tier")
        app.navigationBars.buttons.firstMatch.tap()

        // 출석 20 + 룰렛 30 + 광고 50 = 100P. 꼭 한 편을 열 수 있다.
        app.tabBars.buttons["홈"].tap()
        app.buttons["hero-play"].firstMatch.tap()
        let open = app.buttons["lock-open"]
        XCTAssertTrue(open.waitForExistence(timeout: 25))
        XCTAssertEqual(open.label, "100P로 보기")
        keepShot("63-locked")
        open.tap()
        XCTAssertTrue(app.otherElements["lock-panel"].waitForNonExistence(timeout: 10))
        keepShot("64-opened")
    }

    func testFreeEpisodesOpenByThemselvesThenBuyVip() async throws {
        let app = try await launch(freeEpisodes: 1)
        app.buttons["hero-play"].firstMatch.tap()
        see(app, "무료 시청 1편을 썼어요", 25)
        let download = app.buttons["download"]
        XCTAssertTrue(download.waitForExistence(timeout: 10))
        // 앞서 돌린 테스트가 받아 둔 것이 남아 있으면 지우고 시작한다.
        if !download.label.contains("다운로드") {
            download.tap()
            app.buttons["지우기"].firstMatch.tap()
            XCTAssertTrue(app.buttons.matching(identifier: "download").matching(NSPredicate(format: "label CONTAINS '다운로드'")).firstMatch.waitForExistence(timeout: 10))
            sleep(1)
        }
        download.tap()
        let buy = app.buttons["buy-vip"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["plan-yearly"].waitForExistence(timeout: 10))
        see(app, "20% 할인")
        keepShot("65-vip")
        app.buttons["plan-monthly"].tap()
        see(app, "12,900")
        buy.tap()
        see(app, "VIP를 이용하고 있어요", 20)
        keepShot("66-vip-active")
        app.buttons["닫기"].firstMatch.tap()
        // 보던 영상을 다시 열지 않아도 1080p 와 다운로드가 풀려야 한다.
        app.buttons["재생 설정"].tap()
        XCTAssertTrue(app.buttons.containing(NSPredicate(format: "label CONTAINS '화질'")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["1080p는 VIP"].exists)
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)).tap()
        sleep(1)
        app.buttons["download"].tap()
        XCTAssertFalse(app.buttons["buy-vip"].waitForExistence(timeout: 2))
        XCTAssertTrue(app.buttons.matching(identifier: "download").matching(NSPredicate(format: "label CONTAINS '받음'")).firstMatch.waitForExistence(timeout: 60))
        keepShot("66-download")
        app.navigationBars.buttons.firstMatch.tap()
        // 서버가 사라져도 받아 둔 회차는 보관함에서 바로 재생된다.
        app.tabBars.buttons["프로필"].tap()
        app.buttons.containing(NSPredicate(format: "label BEGINSWITH '보관함'")).firstMatch.tap()
        app.buttons["다운로드"].firstMatch.tap()
        let saved = app.buttons.containing(NSPredicate(format: "label CONTAINS '작품 1'")).firstMatch
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        keepShot("66-library")
        server.stop()
        saved.tap()
        XCTAssertTrue(app.otherElements["player"].waitForExistence(timeout: 15))
        sleep(2)
        keepShot("66-offline")
    }

    func testVipSeesNoAds() async throws {
        let app = try await launch(freeEpisodes: 1)
        app.tabBars.buttons["보너스"].tap()
        app.buttons["vip-card"].tap()
        let buy = app.buttons["buy-vip"]
        XCTAssertTrue(app.buttons["plan-yearly"].waitForExistence(timeout: 10))
        buy.tap()
        see(app, "VIP를 이용하고 있어요", 20)
        app.buttons["닫기"].firstMatch.tap()
        see(app, "VIP 이용 중")
        XCTAssertFalse(app.buttons["watch-ad"].exists)
        keepShot("67-bonus-vip")
        app.tabBars.buttons["프로필"].tap()
        see(app, "VIP 회원")
        let manage = app.buttons["profile-vip"]
        reach(app, manage)
        XCTAssertTrue(manage.label.contains("구독 관리"))
        keepShot("68-profile-vip")
    }

    /// Google 의 시험용 광고가 실제로 뜨는지. 인터넷과 광고 재고에 달려 있어 부를 때만 돈다.
    func testGoogleTestAdAppears() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["REAL_ADS"] != nil, "TEST_RUNNER_REAL_ADS=1 로 실행")
        let app = try await launch(freeEpisodes: 0, fakesAds: false)
        app.tabBars.buttons["보너스"].tap()
        let ad = app.buttons["watch-ad"]
        reach(app, ad)
        ad.tap()
        sleep(12)
        keepShot("90-google-ad")
        XCTAssertFalse(ad.isHittable)
    }

    func testReelAsksBeforeSpendingAFreeEpisode() async throws {
        let app = try await launch(freeEpisodes: 3)
        app.tabBars.buttons["추천"].tap()
        if app.buttons["taste-skip"].waitForExistence(timeout: 3) { app.buttons["taste-skip"].tap() }
        let open = app.buttons["lock-open"]
        XCTAssertTrue(open.waitForExistence(timeout: 25))
        XCTAssertEqual(open.label, "무료로 보기")
        keepShot("69-reel-locked")
        open.tap()
        XCTAssertTrue(app.otherElements["lock-panel"].waitForNonExistence(timeout: 10))
    }
}
