import XCTest

/// Apple 로 처음 온 사람이 가입을 마치고 들어오는 길.
@MainActor
final class AppleSignInTests: XCTestCase {
    func testNewcomerFinishesSignUp() async throws {
        continueAfterFailure = false
        let server = try MockServer(handler: MemberWorld.respond)
        defer { server.stop() }
        let app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult"]
        app.launchEnvironment = ["ILOG_ORIGIN": try await server.start(), "ILOG_FAKE_APPLE": "1"]
        app.launch()
        app.openSignIn()
        let apple = app.buttons["apple-signin"]
        XCTAssertTrue(apple.waitForExistence(timeout: 10))
        keepShot("40-signin-with-apple")
        apple.tap()
        let name = app.textFields["name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        XCTAssertEqual(name.value as? String, "김관객")
        XCTAssertFalse(app.buttons["social-finish"].isEnabled)
        app.buttons["edit-handle"].tap()
        let handle = app.textFields["handle"]
        XCTAssertTrue(handle.waitForExistence(timeout: 5))
        handle.tap()
        handle.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 24) + "admin\n")
        app.textFields["birth-date"].tap()
        app.textFields["birth-date"].typeText("19950615")
        app.acceptTerms()
        keepShot("41-apple-profile")
        app.buttons["social-finish"].tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS '쓸 수 없는 아이디'")).firstMatch.waitForExistence(timeout: 5))
        handle.tap()
        handle.typeText("2\n")
        app.buttons["social-finish"].tap()
        XCTAssertTrue(app.staticTexts["테스터"].waitForExistence(timeout: 15))
    }
}
