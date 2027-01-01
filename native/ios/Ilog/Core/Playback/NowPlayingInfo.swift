import AVFoundation

/// 잠금 화면과 AirPlay 에 보이는 제목.
enum NowPlayingInfo {
    static func items(title: String) -> [AVMetadataItem] { [item(.commonIdentifierTitle, title), item(.commonIdentifierArtist, "드림픽소")] }

    private static func item(_ identifier: AVMetadataIdentifier, _ value: String) -> AVMetadataItem {
        let item = AVMutableMetadataItem()
        item.identifier = identifier
        item.value = value as NSString
        item.extendedLanguageTag = "und"
        return item
    }
}
