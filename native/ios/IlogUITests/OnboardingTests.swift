import XCTest

/// 앱을 처음 켠 사람의 길.
@MainActor
final class OnboardingTests: XCTestCase {
    private func shot(_ name: String) {
        sleep(1)
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func launchFresh() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "NO"]
        app.launch()
        return app
    }

    func testAdultChoosesEverything() throws {
        let app = launchFresh()
        let next = app.buttons["onboarding-next"]
        XCTAssertTrue(app.buttons["audience-adult"].waitForExistence(timeout: 10))
        XCTAssertFalse(next.isEnabled)
        shot("30-audience")
        app.buttons["audience-adult"].tap()
        shot("31-audience-chosen")
        next.tap()
        XCTAssertTrue(app.staticTexts["취향에 맞게 추천할까요?"].waitForExistence(timeout: 5))
        shot("32-activity")
        next.tap()
        XCTAssertTrue(app.switches["topic-popular"].waitForExistence(timeout: 5))
        // 광고성 정보는 꺼진 채로 시작해야 한다.
        XCTAssertEqual(app.switches["topic-popular"].value as? String, "0")
        XCTAssertEqual(app.switches["topic-newWork"].value as? String, "1")
        shot("33-alerts")
        next.tap()
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for label in ["허용", "Allow"] where springboard.buttons[label].waitForExistence(timeout: 4) { springboard.buttons[label].tap(); break }
        XCTAssertTrue(app.buttons["hero-play"].firstMatch.waitForExistence(timeout: 20))
    }

    func testTasteSurveyShapesRecommendations() throws {
        let app = XCUIApplication()
        // 설문을 아직 하지 않은 상태로 되돌린다.
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult", "-ilog.taste", "none"]
        app.launch()
        // iPad 의 탭은 위쪽에 있어 탭 막대로 잡히지 않는다.
        let tab = app.tabBars.buttons["추천"].firstMatch
        XCTAssertTrue(app.buttons["추천"].firstMatch.waitForExistence(timeout: 10))
        (tab.exists ? tab : app.buttons["추천"].firstMatch).tap()
        XCTAssertTrue(app.buttons["genre-fantasy"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["taste-next"].isEnabled)
        app.buttons["genre-fantasy"].tap()
        app.buttons["genre-horror"].tap()
        shot("35-genres")
        app.buttons["taste-next"].tap()
        XCTAssertTrue(app.buttons["format-FILM"].waitForExistence(timeout: 5))
        app.buttons["format-FILM"].tap()
        shot("36-formats")
        app.buttons["taste-next"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH '좋아하는'")).firstMatch.waitForExistence(timeout: 20))
        shot("38-result")
    }

    func testChildIsNotAskedForTrackingOrPromotions() throws {
        let app = launchFresh()
        XCTAssertTrue(app.buttons["audience-child"].waitForExistence(timeout: 10))
        app.buttons["audience-child"].tap()
        app.buttons["onboarding-next"].tap()
        XCTAssertTrue(app.switches["topic-newWork"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.switches["topic-popular"].exists)
        XCTAssertFalse(app.staticTexts["취향에 맞게 추천할까요?"].exists)
        shot("34-child")
        app.buttons["onboarding-later"].tap()
        XCTAssertTrue(app.buttons["hero-play"].firstMatch.waitForExistence(timeout: 20))
    }
}
