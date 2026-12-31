import XCTest

/// 서버에 포인트 제도를 켜기 전에 화면을 만져 보는 체험판. 로그인하지 않아도 눌러 볼 수 있어야 한다.
@MainActor
final class BonusDemoTests: XCTestCase {
    func testGuestCanTryTheBonusPage() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult", "-ilog.demoRewards", "YES"]
        app.launch()
        app.tabBars.buttons["보너스"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["wallet-balance"].waitForExistence(timeout: 15))
        if app.buttons["claim-attendance"].exists { app.buttons["claim-attendance"].tap() }
        XCTAssertTrue(app.descendants(matching: .any)["attendance-done"].waitForExistence(timeout: 10))
        app.buttons["open-roulette"].tap()
        if app.buttons["spin-roulette"].waitForExistence(timeout: 5) { app.buttons["spin-roulette"].tap() }
        XCTAssertTrue(app.buttons["close-roulette"].waitForExistence(timeout: 15))
        app.buttons["close-roulette"].tap()
        XCTAssertTrue(app.buttons["point-history"].waitForExistence(timeout: 5))
        sleep(1)
        keepShot("70-demo")
        app.buttons["point-history"].tap()
        XCTAssertTrue(app.staticTexts["출석체크"].firstMatch.waitForExistence(timeout: 10))
    }
}
