import XCTest

/// 이메일로 가입해 메일을 확인하고 첫 영상을 올리러 가는 길.
@MainActor
final class SignUpTests: XCTestCase {
    func testViewerSignsUpAndStartsUploading() async throws {
        continueAfterFailure = false
        let server = try MockServer(handler: MemberWorld.respond)
        defer { server.stop() }
        let app = XCUIApplication()
        app.launchArguments = ["-ilog.onboarded", "YES", "-ilog.audience", "adult"]
        app.launchEnvironment = ["ILOG_ORIGIN": try await server.start()]
        app.launch()
        app.openSignIn()
        XCTAssertTrue(app.buttons["signup"].waitForExistence(timeout: 10))
        app.buttons["signup"].tap()

        let email = app.textFields["email"]
        XCTAssertTrue(email.waitForExistence(timeout: 10))
        email.tap()
        email.typeText("new@ilog.test\n")
        // 시뮬레이터의 강력한 암호 제안이 가려진 칸의 입력을 가로챈다.
        app.buttons["비밀번호 보기"].tap()
        let password = app.textFields["비밀번호"]
        password.tap()
        password.typeText("newcomer-password\n")
        let name = app.textFields["name"]
        name.tap()
        name.typeText("Jane Doe\n")
        XCTAssertTrue(app.staticTexts["@jane_doe2"].waitForExistence(timeout: 10))
        let birth = app.textFields["birth-date"]
        birth.tap()
        birth.typeText("19950615")
        keepShot("45-signup")
        app.acceptTerms()
        keepShot("46-signup-ready")
        app.buttons["finish-signup"].tap()

        let confirmed = app.buttons["mail-confirmed"]
        XCTAssertTrue(confirmed.waitForExistence(timeout: 10))
        keepShot("47-verify-mail")
        confirmed.tap()
        XCTAssertTrue(app.staticTexts["새내기"].waitForExistence(timeout: 15))

        sleep(2)
        let studio = app.buttons.containing(NSPredicate(format: "label BEGINSWITH '스튜디오'")).firstMatch
        for _ in 0..<3 where studio.frame.maxY > app.frame.height - 110 { app.swipeUp() }
        studio.tap()
        let upload = app.buttons["영상 올리기"]
        XCTAssertTrue(upload.waitForExistence(timeout: 10))
        keepShot("48-first-upload")
        upload.tap()
        XCTAssertTrue(app.webViews.staticTexts["영상 올리기 화면"].waitForExistence(timeout: 20))

        // 다음 테스트에 이 사람이 남지 않게 나온다.
        app.terminate()
        app.launch()
        app.openSignIn()
    }
}
