# 드림픽소(Dreamfixo) iOS 앱

드림픽소(`https://dreamfixo.com`)의 네이티브 iPhone, iPad 앱입니다. 웹과 같은 서버, 같은 계정, 같은 데이터를 씁니다.

- **언어와 UI:** Swift 6 (동시성 검사 `complete`, 경고도 오류로 처리), SwiftUI, Observation
- **재생:** AVFoundation, AVKit (HLS, 전체 화면, PiP, AirPlay)
- **최소 버전:** iOS 18
- **외부 라이브러리:** Google Mobile Ads 하나. 광고로 포인트를 주려면 광고사의 확인이 필요해 넣었습니다. 아는 파일은 `Core/Ads/AdMobAds.swift` 뿐이고, 사람이 광고를 누르기 전에는 시작하지 않습니다. 더 추가하려면 이 문서에 이유를 먼저 적습니다.

## 화면 구조

- **아래쪽 탭:** 추천, 바로보기, 홈, 보너스, 프로필. 홈이 가운데에 있고 앱을 켜면 홈에서 시작합니다. `App/RootView.swift`
  - **추천:** 한 편씩 꽉 차게 넘겨 본다. 재생 막대 위의 "에피소드 보기" 로 그 자리에서 회차를 바꾸고, 끝나면 다음 화로 이어진다. 순서는 `Core/Library/Recommender.swift` 가 이 기기의 기록만으로 정한다.
  - **바로보기:** 검색창과 형식 탭이 맨 위에 붙어 있다. 작품은 1/2/2/1 구도(`RowPlanner`)로 놓이고, 보고 있는 줄이 소리 없이 움직인다. 누르면 그 장면부터 이어 본다.
  - **보너스:** 포인트, 7일 출석, 룰렛, 광고, VIP 가 첫 화면에 모두 보인다. 활동 점수와 등급은 한 줄로 들어가 따로 본다. 포인트 제도를 켜지 않은 서버에서는 등급만 보인다.
- **위쪽 막대:** 제목만 둡니다. 프로필에만 오른쪽에 알림과 설정 아이콘이 있습니다. `Shared/TopBar/TopBarTitle.swift`
- **계정에 관한 것:** 로그인, 알림과 메시지, 설정, 스튜디오, 보관함은 모두 프로필 탭에 있습니다. 새 소식 수는 프로필 탭의 배지로 보여 줍니다.
- **검색:** 바로보기 맨 위의 검색창과 프로필 메뉴에서 엽니다.

- **첫 실행:** 관람 연령(필수), 활동 기록 동의, 알림 동의를 차례로 묻습니다. 연령을 고르기 전에는 작품을 받지 않습니다. `Features/Onboarding`
- **추천 첫 진입:** 좋아하는 장르와 형식을 묻습니다. 건너뛸 수 있고 설정에서 다시 고를 수 있습니다. `Shared/Taste`

## 알림

서버에 푸시 발송 기능이 없어, 앱이 iOS 의 백그라운드 새로 고침 시간에 새 소식을 확인해 기기 알림을 띄웁니다. 확인하는 때는 iOS 가 사용 습관을 보고 정하므로 즉시 오지 않을 수 있습니다.

- 무엇을 알릴지는 `Core/Alerts/AlertPlanner.swift` 의 순수한 규칙이 정하고, 허락과 예약은 `AlertCenter` 가 맡습니다.
- 인기 작품과 보너스는 광고성 정보로 다룹니다. 기본값은 꺼짐이고, 제목에 `(광고)`, 본문에 수신 거부 방법을 넣고, 21시부터 8시까지 보내지 않으며, 인기 작품은 하루 한 번을 넘지 않습니다.
- 만 14세 미만일 수 있는 나이대에는 광고성 알림과 활동 기록을 묻지 않습니다.

## 활동 기록

동의한 사람의 하루 합계(본 시간, 끝까지 본 수, 좋아요, 댓글)만 기기에 90일 동안 둡니다. 서버로 보내지 않으므로 App Store 개인정보 항목에 새로 넣을 것이 없습니다. 서버로 보내게 바꾸면 동의 문구, 개인정보 처리방침, `PrivacyInfo.xcprivacy` 를 함께 고쳐야 합니다. `Core/Library/ActivityLog.swift`

## 가입과 첫 업로드

- 이메일, Apple, Google 가입은 같은 입력(`MemberDraft`, `MemberFields`)을 씁니다. 웹과 같이 이름, 아이디, 생년월일, 동의만 묻습니다.
- 아이디는 이름에서 만들고(`HandleSuggestion`) `GET /api/auth/handle` 로 빈 것을 받습니다. 규칙이 서버와 달라지면 `ContractTests` 가 실패합니다.
- 메일을 확인하고 앱으로 돌아오면 다시 로그인하지 않아도 들어갑니다. `VerifyMailView`
- 업로드에는 심사가 없습니다. 시청자가 첫 영상을 올리면 서버가 크리에이터로 바꿉니다. `StudioView`
- 회원의 시청 기록은 그 회원에게만 남습니다. 보는 도중 로그아웃하면 기록을 멈춥니다. `PlayerFactory`

## 포인트와 VIP

규칙과 숫자는 서버(`packages/core/src/rules/rewards.ts`)가 정하고 앱은 그리기만 합니다. 설계와 켜는 방법은 `docs/10_TASKS/T21_REWARDS_VIP.md` 에 있습니다.

- 서버가 `GET /api/rewards` 에 404 를 주면(지금의 운영) 제도가 없는 것으로 보고 지금까지처럼 동작합니다. App Store 결제 서비스도 건드리지 않습니다.
- 열지 않은 회차는 앞부분만 보이고 `LockPanel` 이 여는 방법을 권합니다. 시청 화면은 남은 무료 편수를 스스로 쓰고, 추천에서는 묻습니다.
- **시청 보너스:** `WatchReporter` 가 실제로 튼 시간을 `WatchReports` 가 30초씩 모아 보냅니다. 끊겨서 못 보낸 것은 남겨 두었다가 함께 보내고, 얼마를 인정할지는 서버가 정합니다. 알림 보너스는 광고성이 아닌 소식만 켭니다.
- **구독:** `VipStore` 는 서버가 거래를 받아들인 뒤에만 거래를 끝냅니다. 도중에 끊기면 앱으로 돌아올 때와 다음 실행 때 다시 보냅니다. 안드로이드에서 산 구독도 그대로 쓰이고, 관리는 산 스토어에서 합니다. 서버가 App Store 결제를 확인할 수 없으면(`stores.appStore`) 팔지 않습니다.
- **광고:** 앱이 "봤다" 고 해도 포인트가 쌓이지 않습니다. 광고사가 서버에 보낸 확인을 기다립니다. 맞춤 광고는 끕니다. 만 14세 미만일 수 있는 나이대에는 광고와 룰렛을 보이지 않습니다.
- **다운로드:** `DownloadStore`. 구독이 끝나면 파일은 남지만 재생하지 않습니다. 인터넷이 없을 때는 마지막으로 확인한 구독 기한까지 재생합니다.
- **속도:** `RewardsMemory` 가 그날 마지막으로 본 값을 먼저 그리고 뒤에서 새로 받습니다. 룰렛은 그림을 한 번만 그리고 돌리기만 하며, 전구와 색종이의 시계는 움직일 때만 갑니다.
- **체험판:** 서버를 켜기 전에 화면을 만져 볼 수 있습니다(개발 빌드만). `xcrun simctl spawn booted defaults write kr.signpost.ilog ilog.demoRewards -bool YES`, 끄려면 `NO`.
- 광고 단위는 `Config/Release.xcconfig` 의 `ADMOB_APP_ID`, `ADMOB_REWARDED_UNIT` 에 넣습니다. 광고 단위가 비어 있으면 광고 칸이 보이지 않습니다. 앱 ID 는 비우면 앱이 켜지지 않습니다. 개발 빌드는 Google 의 시험용 광고를 씁니다.
- 결제는 `Config/Vip.storekit` 로 돈 없이 시험합니다. 시뮬레이터가 Xcode 와 같은 버전(지금은 iOS 27.3)이어야 하고, 낮으면 구매 테스트를 건너뜁니다. 상품을 바꾸면 App Store Connect 와 함께 고칩니다.

## Apple 로그인

서버의 `POST /api/auth/apple` 이 신원을 확인합니다. 켜는 방법은 `docs/10_TASKS/T20_APPLE_SIGN_IN.md` 에 있습니다. 출시 빌드는 `GET /api/auth/social` 이 알려 준 공급자의 버튼만 그리므로, 서버를 배포하기 전에는 버튼이 보이지 않습니다. 개발 빌드에서는 화면을 다듬을 수 있게 늘 보입니다.

## Google 로그인

`ASWebAuthenticationSession` 으로 Google 의 화면을 열고 PKCE 로 신원 토큰을 받습니다(`GoogleSignIn`). Google 의 SDK 도, 앱에 넣는 설정도 없습니다. 서버의 `GOOGLE_SIGN_IN_IOS_CLIENT_ID` 를 채우면 단추가 나타납니다. 켜는 방법은 `docs/10_TASKS/T22_GOOGLE_PLAY.md` 에 있습니다.

## 폴더

```text
native/ios/
├─ Config/            버전, 번들 ID, 서버 주소, 빌드 설정 (.xcconfig, Info.plist)
├─ Ilog/
│  ├─ App/            앱 시작점, 객체 조립, 탭, 화면 주소를 화면으로 바꾸는 곳
│  ├─ Core/           화면을 모르는 계층. SwiftUI 를 import 하지 않는다
│  │  ├─ Networking/  Client(전송, 재시도, 오류) / Endpoints(서버 계약) / Queries
│  │  ├─ Models/      Catalog / Social / Messaging / Account / Decoding
│  │  ├─ Session/     로그인, Keychain, 좋아요·팔로우·차단, 알림 배지
│  │  ├─ Rewards/     포인트와 VIP 상태, 지난 값, 체험판
│  │  ├─ Store/       App Store 구독
│  │  ├─ Ads/         보상형 광고
│  │  ├─ Downloads/   VIP 다운로드
│  │  ├─ Library/     시청 기록, 활동 합계, 설정, 홈 보관본, 추천 순서
│  │  ├─ Alerts/      알림 규칙과 예약
│  │  ├─ Playback/    재생 엔진, 조회수·이어보기 규칙, 자막
│  │  ├─ Images/      이미지 축소 해석, 캐시, 배경 대표색
│  │  └─ Support/     로그, 형식, 커서 목록, 연결 감지
│  ├─ DesignSystem/   Foundation / Controls / Media / States. 서비스 도메인을 모른다
│  ├─ Navigation/     화면 주소(Route), 이동(Router), 로그인 문(MemberGate)
│  ├─ Shared/         TopBar / Components / Comments / Player / Taste / Web / Safety / Environment
│  ├─ Features/       화면. 폴더 하나가 기능 하나
│  │                  Recommend, QuickWatch, Home, Bonus, Profile (탭),
│  │                  Watch, Series, Creator, Tag, Search, Library,
│  │                  Inbox, Studio, Settings, Auth, Report, Onboarding
│  └─ Resources/      아이콘, 색, 개인정보 매니페스트
├─ IlogTests/
│  ├─ Architecture/   폴더 규칙 검사
│  ├─ Contract/       서버 스키마와 앱 모델을 필드 단위로 대조
│  └─ ...             나머지는 Ilog/ 의 폴더를 따른다
└─ IlogUITests/       GuestJourney(운영 서버, 읽기만) / MemberJourney(테스트용 가짜 서버)
```

## 의존 규칙

```text
App → Features → Shared → Navigation → DesignSystem → Core
```

1. 왼쪽만 오른쪽을 알 수 있습니다.
2. `Features` 의 폴더끼리는 서로의 타입을 쓰지 않습니다. 이동은 `Route` 로만 합니다.
3. 화면은 `URLSession` 을 직접 쓰지 않습니다. 서버 요청은 `Core/Networking/Endpoints` 에 추가합니다.
4. 파일 하나는 250줄을 넘지 않습니다.

`IlogTests/Architecture/StructureTests.swift` 가 이 규칙을 검사합니다. 어기면 테스트가 실패합니다.

서버에 필드, 열거 값, 오류 코드가 추가됐는데 앱이 모르면 `IlogTests/Contract/ContractTests.swift` 가 실패합니다.

빈 `Group` 에 `.task` 나 `.onAppear` 를 붙이지 않습니다. 안에 그릴 것이 없으면 불리지 않습니다. 항상 있는 틀(`ZStack`, `ScrollView`)을 씁니다.

## 예외 처리 원칙

| 상황                     | 처리                                                      |
| ------------------------ | --------------------------------------------------------- |
| 읽기 요청의 일시적 실패  | 간격을 늘려 최대 3번. 서버의 `Retry-After` 를 따른다      |
| 쓰기 요청의 실패         | 자동으로 반복하지 않는다. 입력을 남기고 알린다            |
| 오프라인                 | 보던 목록과 로그인 상태를 유지한다                        |
| 세션 폐기 (401)          | 이 기기의 세션을 지우고 다시 로그인하도록 안내한다        |
| 목록의 항목 하나가 깨짐  | 그 항목만 빼고 기록을 남긴다. 전부 깨지면 오류로 보여준다 |
| 서버가 새 열거 값을 추가 | `OpenEnum` 의 기본값으로 읽는다                           |
| 좋아요, 팔로우 실패      | 화면을 먼저 바꾸고, 실패하면 되돌린다                     |
| 재생 실패                | 재생 주소를 새로 받아 끊긴 자리에서 잇는다                |

사용자 메시지는 서버의 한국어 문구를 그대로 씁니다. 로그에는 `requestId` 가 남아 서버 로그와 맞춰 볼 수 있습니다.

## 개발

```bash
open native/ios/Ilog.xcodeproj

xcodebuild test -project native/ios/Ilog.xcodeproj -scheme Ilog \
  -destination 'platform=iOS Simulator,name=iPhone 18 Pro'
```

새 파일은 폴더에 넣기만 하면 프로젝트에 들어갑니다. `project.pbxproj` 는 외부 라이브러리를 바꿀 때만 고칩니다.

버전은 `Config/Base.xcconfig` 의 `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` 에서만 올립니다.

## 속도

사용자가 기다린 시간은 `Speed` 가 기록합니다. Console 에서 category `speed` 로 볼 수 있습니다.

```bash
TEST_RUNNER_MEASURE_SPEED=1 xcodebuild test -project native/ios/Ilog.xcodeproj -scheme Ilog \
  -destination 'platform=iOS Simulator,name=iPhone 17e' -only-testing:IlogUITests/SpeedProbe
```

빠르게 하는 방법은 세 가지이고, 새 화면도 같은 방법을 씁니다.

1. **지난번 것을 먼저 보여 준다.** `FeedSnapshot`
2. **누르기 전에 받아 둔다.** `PlayerPool` 이 가장 누를 만한 작품 하나의 첫 부분을 준비한다. 저데이터 모드에서는 하지 않는다.
3. **돌아왔을 때 다시 받지 않는다.** 화면의 `.task` 는 돌아올 때마다 불리므로, 이미 받은 것인지 먼저 본다.

## 서버에 없어서 앱이 돌아가는 부분

아래 API 가 생기면 해당 코드를 지우고 바꿉니다.

| 필요한 정보                      | 지금의 방법                                        | 위치                             |
| -------------------------------- | -------------------------------------------------- | -------------------------------- |
| 크리에이터 프로필, 팔로우 여부   | 검색 결과와 팔로잉 피드로 추정                     | `CreatorView`, `EngagementStore` |
| 크리에이터별 작품, 좋아요한 작품 | 최신 피드를 걸러 쓴다                              | `FeedScan`                       |
| 상세 화면의 좋아요 여부          | 피드에서 본 값만 안다                              | `EngagementStore`                |
| 시청 기록 목록                   | 이 기기에 저장한다. 이어보기 위치는 서버 값이 우선 | `WatchHistory`                   |
| 작품의 장르                      | 태그를 장르로 묶어 본다                            | `Genre`                          |
| 차단 목록                        | 이 기기에서 차단한 것만 보인다                     | `EngagementStore`                |
| 마케팅 수신 동의의 현재 값       | 스위치 대신 받기, 받지 않기 버튼                   | `CommunicationSection`           |
| 내 등급의 전체 점수              | 가입 점수만 앱이 셈하고, 나머지는 웹 화면을 연다   | `TierPageView`                   |
| 스튜디오                         | 로그인된 웹 스튜디오를 앱 안에서 연다              | `Features/Studio`                |
| 프로필 사진 바꾸기               | 없음. 웹에도 사진을 올리는 API 가 없다             | `EditProfileView`                |
| 웹 링크로 앱 열기                | 없음. 서버에 연결 파일(AASA)이 없다                | `Router`                         |
| 제휴(Higgsfield) 작품 재생       | 웹 페이지로 연다                                   | `SearchResult`                   |
