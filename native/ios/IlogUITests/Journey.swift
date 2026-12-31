import XCTest

/// 여러 여정이 함께 쓰는 손동작.
@MainActor
extension XCUIApplication {
    /// 로그인 창을 연다. 앞선 테스트가 로그인해 둔 상태면 먼저 나온다.
    func openSignIn() {
        tabBars.buttons["프로필"].tap()
        if !buttons["profile-signin"].waitForExistence(timeout: 4) {
            for _ in 0..<5 where !buttons["로그아웃"].isHittable { swipeUp() }
            buttons["로그아웃"].firstMatch.tap()
            buttons.matching(identifier: "로그아웃").allElementsBoundByIndex.last?.tap()
            for _ in 0..<4 where !buttons["profile-signin"].isHittable { swipeDown() }
        }
        buttons["profile-signin"].tap()
    }

    /// 이미 로그인해 있으면 그대로 두고 홈으로 간다.
    func signInAsTester() {
        let home = tabBars.buttons["홈"].firstMatch
        tabBars.buttons["프로필"].firstMatch.tap()
        guard buttons["profile-signin"].waitForExistence(timeout: 4) else { home.tap(); return }
        buttons["profile-signin"].tap()
        let identifier = textFields["identifier"]
        XCTAssertTrue(identifier.waitForExistence(timeout: 10))
        identifier.tap()
        identifier.typeText("tester")
        let password = secureTextFields.firstMatch
        password.tap()
        password.typeText("correct-password\n")
        XCTAssertTrue(buttons["profile-signin"].waitForNonExistence(timeout: 15))
        // iOS 가 띄우는 암호 저장 제안.
        let later = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["지금 안 함"]
        for button in [buttons["지금 안 함"], later] where button.waitForExistence(timeout: 4) { button.tap(); break }
        // 로그인 창이 다 내려간 뒤에 눌러야 탭이 무시되지 않는다.
        XCTAssertTrue(identifier.waitForNonExistence(timeout: 10))
        sleep(1)
        for _ in 0..<4 where !home.isSelected { home.tap(); sleep(1) }
    }

    func acceptTerms() {
        let row = switches["accept-terms"]
        for _ in 0..<3 where !row.isHittable { swipeUp() }
        row.switches.firstMatch.exists ? row.switches.firstMatch.tap() : row.tap()
    }
}

@MainActor
extension XCTestCase {
    func keepShot(_ name: String) {
        sleep(1)
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
