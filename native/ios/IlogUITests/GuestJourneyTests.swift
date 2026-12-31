import XCTest

/// 로그인하지 않은 사람이 운영 서버에서 실제로 걷는 길. 데이터를 바꾸는 동작은 하지 않는다.
@MainActor
final class GuestJourneyTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult", "-ilog.recordsActivity", "YES"]
        app.launch()
    }

    private func shot(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func tab(_ name: String) { app.tabBars.buttons[name].firstMatch.exists ? app.tabBars.buttons[name].firstMatch.tap() : app.buttons[name].firstMatch.tap() }
    private func back() { app.navigationBars.buttons.firstMatch.tap() }

    func testHomeWatchAndLibrary() throws {
        let play = app.buttons["hero-play"].firstMatch
        XCTAssertTrue(play.waitForExistence(timeout: 20))
        sleep(2)
        shot("01-home")
        app.swipeUp()
        sleep(1)
        shot("01-home-below")
        for _ in 0..<2 where !play.isHittable { app.swipeDown() }
        play.tap()
        XCTAssertTrue(app.buttons["more"].waitForExistence(timeout: 20))
        sleep(8)
        shot("02-watch")
        XCTAssertFalse(app.buttons["다시 시도"].exists)
        back()
        XCTAssertTrue(app.staticTexts["이어보기"].waitForExistence(timeout: 10))
        tab("프로필")
        XCTAssertTrue(app.staticTexts["최근 본 작품"].waitForExistence(timeout: 10))
        shot("03-profile")
        let library = app.buttons.containing(NSPredicate(format: "label BEGINSWITH '보관함'")).firstMatch
        for _ in 0..<3 where library.frame.maxY > app.frame.height - 110 { app.swipeUp() }
        library.tap()
        XCTAssertTrue(app.staticTexts["최근 본 작품"].waitForExistence(timeout: 10))
        shot("04-library")
    }

    func testRecommendSwipeAndFullScreen() throws {
        tab("추천")
        if app.buttons["taste-skip"].waitForExistence(timeout: 3) { app.buttons["taste-skip"].tap() }
        let position = app.otherElements["재생 위치"].firstMatch
        XCTAssertTrue(position.waitForExistence(timeout: 20))
        sleep(3)
        shot("05-recommend")
        XCTAssertTrue(app.buttons["팔로잉"].isHittable)
        app.swipeUp()
        sleep(3)
        shot("06-recommend-next")
        let full = app.buttons["reel-fullscreen"].firstMatch
        XCTAssertTrue(full.waitForExistence(timeout: 5))
        app.buttons.matching(identifier: "reel-fullscreen").allElementsBoundByIndex.first { $0.isHittable }?.tap()
        XCTAssertTrue(app.buttons["전체 화면 닫기"].waitForExistence(timeout: 10))
        sleep(2)
        shot("07-fullscreen")
        app.buttons["전체 화면 닫기"].tap()
        sleep(2)
        shot("08-after-fullscreen")
        // 닫은 뒤에도 한 작품이 화면에 꼭 맞게 놓여 있어야 한다.
        let bar = app.otherElements.matching(identifier: "재생 위치").allElementsBoundByIndex.first { $0.isHittable } ?? app.otherElements["재생 위치"].firstMatch
        XCTAssertGreaterThan(bar.frame.midY, app.frame.height * 0.8)
        for _ in 0..<2 { app.swipeUp(); sleep(2) }
        shot("08-portrait")
    }

    func testQuickWatchPreviewsThenOpens() throws {
        tab("바로보기")
        XCTAssertTrue(app.buttons["소리 켜기"].waitForExistence(timeout: 20))
        sleep(2)
        shot("09-quick")
        // 탭은 화면 맨 위에 있고, 내려도 그 자리에 있다.
        let all = app.buttons["category-ALL"]
        XCTAssertLessThan(all.frame.midY, 200)
        app.swipeUp()
        sleep(3)
        XCTAssertLessThan(all.frame.midY, 200)
        // 검색창도 내려간 자리에서 바로 누를 수 있어야 한다.
        XCTAssertTrue(app.buttons["open-search"].isHittable)
        shot("10-quick-scrolled")
        app.buttons["category-FILM"].tap()
        XCTAssertTrue(app.buttons["소리 켜기"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["category-FILM"].isSelected)
        sleep(2)
        shot("10-quick-films")
        app.buttons["sort"].firstMatch.tap()
        app.buttons["인기순"].firstMatch.tap()
        XCTAssertTrue(app.buttons["소리 켜기"].waitForExistence(timeout: 10))
        sleep(2)
        shot("10-quick-popular")
        app.swipeLeft()
        sleep(1)
        XCTAssertFalse(app.buttons["category-FILM"].isSelected)
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'quick-'")).allElementsBoundByIndex.first { $0.isHittable }?.tap()
        XCTAssertTrue(app.buttons["more"].waitForExistence(timeout: 20))
    }

    func testBonus() throws {
        tab("보너스")
        XCTAssertTrue(app.staticTexts["점수 쌓는 방법"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["이번 주 내 활동"].exists)
        shot("11-bonus")
        app.swipeUp()
        sleep(1)
        shot("12-bonus-tiers")
    }

    func testSearchFromQuickWatch() throws {
        tab("바로보기")
        XCTAssertTrue(app.buttons["open-search"].waitForExistence(timeout: 20))
        app.buttons["open-search"].tap()
        XCTAssertTrue(app.buttons["#action"].waitForExistence(timeout: 20))
        sleep(1)
        shot("13-search")
        let field = app.searchFields.firstMatch
        field.tap()
        field.typeText("fi")
        XCTAssertTrue(app.buttons.containing(NSPredicate(format: "label CONTAINS 'fight'")).firstMatch.waitForExistence(timeout: 20))
    }

    func testAccountLivesInProfile() throws {
        tab("프로필")
        let studio = app.buttons.containing(NSPredicate(format: "label BEGINSWITH '스튜디오'")).firstMatch
        XCTAssertTrue(studio.waitForExistence(timeout: 10))
        for _ in 0..<3 where studio.frame.maxY > app.frame.height - 110 { app.swipeUp() }
        studio.tap()
        XCTAssertTrue(app.staticTexts["내 작품을 세상에 공개하세요"].waitForExistence(timeout: 10))
        back()
        for _ in 0..<2 where !app.buttons["profile-signin"].isHittable { app.swipeDown() }
        app.buttons["profile-signin"].tap()
        XCTAssertTrue(app.textFields["identifier"].waitForExistence(timeout: 10))
        sleep(1)
        shot("14-signin")
        app.buttons["signup"].tap()
        XCTAssertTrue(app.buttons["finish-signup"].waitForExistence(timeout: 10))
    }
}
