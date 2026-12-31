import UIKit

/// 화면 낭독기가 영상 소리 위로 자막을 읽지 않도록 접근성에서는 뺀다. (웹과 같은 규칙)
@MainActor
final class SubtitleLabel {
    private let label = UILabel()

    init() {
        label.numberOfLines = 0
        label.textAlignment = .center
        label.textColor = .white
        label.adjustsFontForContentSizeCategory = true
        label.font = .preferredFont(forTextStyle: .headline)
        label.backgroundColor = UIColor.black.withAlphaComponent(0.65)
        label.layer.cornerRadius = 4
        label.clipsToBounds = true
        label.isHidden = true
        label.isAccessibilityElement = false
    }

    func attach(to view: UIView) {
        label.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            label.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, multiplier: 0.9),
        ])
    }

    func show(_ text: String?, language: String?) {
        label.isHidden = text == nil
        label.text = text.map { " \($0) " }
        label.accessibilityLanguage = language
    }
}
