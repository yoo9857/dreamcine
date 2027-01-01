# T21 — VIP 구독, 포인트, 출석, 룰렛, 광고 보상

> 상태: **구현 중**. VIP 혜택, 가격, 광고사는 2026-12-31 에 확정했다. 운영에서는 `REWARDS_ENABLED=false` 로 꺼 둔다.

## 목표

처음 10편은 그냥 보고, 그 뒤에는 포인트로 본다. 포인트는 출석, 룰렛, 광고 시청으로 모은다.
VIP 는 포인트 없이 모두 보고 광고를 만나지 않는다.

## 규칙

포인트는 한 종류다. 활동 **점수**(등급, T16)와 다른 값이며 화면에서도 "점수" 와 "포인트" 로 나눠 부른다.

| 항목 | 값 (제안) | 비고 |
|---|---|---|
| 무료 회차 | 계정마다 처음 10편 | 다시 보는 회차는 세지 않는다 |
| 회차 열기 | 100P | 한 번 열면 계속 볼 수 있다 |
| 광고 1회 | 50P, 하루 10회까지 | 광고 2회 = 1편 |
| 출석 | 10, 10, 20, 20, 30, 30, 100P | 7일마다 처음으로. 빠지면 첫날부터 |
| 룰렛 | 하루 1회, 무료 | 아래 확률 |

### VIP

| 혜택 | 내용 |
|---|---|
| 드라마 무제한 | 포인트와 무료 편수를 쓰지 않고 모든 회차를 본다 |
| 광고 제거 | 광고를 볼 일이 없다. 광고 미션도 보이지 않는다 |
| 다운로드 | 회차를 기기에 받아 둔다. 구독이 끝나면 재생되지 않는다 |
| 1080p | 구독하지 않으면 720p 까지 고를 수 있다 |
| 빠른 재생 | 다음에 볼 작품을 더 많이, 더 길게 미리 받는다 |
| VIP 배지 | 프로필과 댓글의 이름 옆 |

월 12,900원, 연 123,000원(12개월 값 154,800원에서 20.5% 할인). 값의 정본은 App Store 이고
앱은 스토어가 준 가격과 거기서 계산한 할인율만 보여 준다.

### 룰렛 확률

| 룰렛 | 10P | 20P | 30P | 50P | 100P | 300P |
|---|---|---|---|---|---|---|
| 확률 | 40% | 30% | 15% | 10% | 4% | 1% |

평균 26.5P 다. 출석(하루 평균 약 31P)과 합치면 광고를 보지 않아도 이틀에 한 편쯤 볼 수 있다.

- 하루의 기준은 한국 시간 0시다.
- 본인 작품과 제휴(Higgsfield) 작품은 세지 않는다.
- 열지 않은 회차도 앞부분은 보인다(길이의 30%, 5~60초). 그 뒤를 보려고 열 때(`unlock`)에만 센다.
  재생을 통째로 막지 않아서 추천처럼 넘겨 보는 화면이 끊기지 않고, 제도를 모르는 웹도 그대로 돈다.
- 비회원은 앞부분만 본다. 로그인하면 무료 10편이 시작된다.
- 포인트는 팔지 않고, 현금이나 상품으로 바꿀 수 없다.

## 지켜야 할 것

1. **계산은 서버만 한다.** 앱은 결과를 그린다. 룰렛도 서버가 뽑고 앱은 그 칸에서 멈춘다.
2. **같은 요청이 두 번 와도 한 번만 준다.** 장부(`point_entry`)의 `(user_id, key)` 를 유일하게 두고, 지갑 행을 잠근 채 처리한다.
3. **광고 보상은 광고사의 서명된 서버 알림으로만 준다.** 앱이 "봤다" 고 보내는 것은 믿지 않는다. (AdMob SSV)
4. **iOS 의 구독은 App Store 결제만 쓴다.** 거래 서명을 서버가 확인하고, 갱신과 환불은 App Store Server Notifications V2 로 받는다. (심사 지침 3.1.1)
5. **광고는 선택이다.** 앱이나 광고를 평가, 설치, 추적 허용과 묶지 않는다. (3.2.2(x), 5.1.2(i))
6. **룰렛 확률을 화면에 보여 준다.** 추첨을 돈이나 포인트로 더 돌리게 하지 않는다.
7. **스위치로 켠다.** `REWARDS_ENABLED` 가 꺼져 있으면 재생은 지금과 똑같이 무료이고 앱도 지금의 보너스 화면을 보여 준다.

## 켜기 전에 풀어야 하는 것

| 문제 | 이유 |
|---|---|
| 영상 주소가 공개되어 있다 | HLS 주소를 알면 누구나 본다. 07_AUTH_SECURITY §4 가 유료화 때 토큰 인증을 넣기로 정해 두었다 |
| 공개 작품이 7편이다 (2026-12-31) | 무료 10편을 다 쓸 수 없어 포인트를 쓸 일이 없다 |
| 웹에는 제도가 없다 | 재생 응답의 `access` 를 웹이 아직 읽지 않아 웹에서는 모두 무료다. 웹에도 같은 화면이 있어야 한다 |
| `/ads-plan` 이 월 6,900원 광고형 요금제를 안내한다 | VIP 와 이름, 값, 혜택이 겹친다. 하나로 정리해야 한다 |
| 약관에 유료 이용과 정산 조항이 없다 | 회원 작품으로 구독료와 광고 수익을 받으려면 창작자와의 배분, 환불, 미성년자 결제를 정해야 한다. 법률 검토 대상 |

## 운영에서 켜는 방법

배포 순서는 마이그레이션 → 웹이다. 새 웹은 `user.vip_until` 을 읽으므로 순서가 바뀌면 모든 회원
조회가 실패한다. 스위치가 꺼진 채로 배포해도 되고, 그동안 바뀌는 것은 없다.

1. **App Store Connect:** 유료 앱 계약과 계좌, 세금 정보를 마친다. 구독 그룹 하나에
   `kr.signpost.ilog.vip.monthly`(1개월), `kr.signpost.ilog.vip.yearly`(1년)를 만든다. 가족 공유는 끈다.
2. **App Store 서버 알림:** 버전 2, 운영과 샌드박스 주소 모두
   `https://dreamfixo.com/api/membership/apple/notifications` 로 등록하고 시험 알림을 보내 200 을 확인한다.
3. **AdMob:** iOS 앱과 보상형 광고 단위를 만들고, 서버 측 확인(SSV) 주소에
   `https://dreamfixo.com/api/rewards/ads/admob` 를 넣어 "주소 확인" 을 누른다. 4번을 먼저 해야 통과한다.
4. 웹에 아래 값을 등록하고 다시 띄운다.
   `REWARDS_ENABLED=true`, `APP_STORE_BUNDLE_ID=kr.signpost.ilog`,
   `ADMOB_REWARDED_UNIT_ID`(`ca-app-pub-…/…` 전체).
5. 끄려면 `REWARDS_ENABLED=false` 로 되돌린다. 포인트와 구독 기록은 남고 모든 회차가 열린다.

알림이 거절되면 웹 로그의 `app store notification rejected`, `ad callback rejected` 줄에 이유가 남는다.
App Store 의 구독은 회원이 탈퇴해도 저절로 끝나지 않는다. 앱의 계정 삭제 화면이 먼저 해지하라고 알려야 한다.

## 정한 것

- 무료 10편은 계정마다 **한 번**이다. 숫자는 `REWARD_POLICY.FREE_EPISODES`.
- 광고는 Google AdMob 의 보상형 광고만 쓴다. 앱의 첫 외부 라이브러리다.
- 새 에러코드를 만들지 않는다. 이미 받은 보상과 모자란 포인트는 오류가 아니라 정상 응답으로 답한다.
- `/ads-plan` 의 광고형 6,900원 요금제를 어떻게 할지는 아직 정하지 않았다.

## 만들 것

### 서버

| 경로 | 책임 |
|---|---|
| `packages/core/src/rules/rewards.ts` | 위 표의 숫자와 계산. 연속 출석, 룰렛 칸 고르기 |
| `packages/core/src/schemas/rewards.schema.ts` | 요청과 응답의 모양 |
| `prisma/schema.prisma` + 마이그레이션 | `point_wallet`, `point_entry`, `episode_unlock`, `membership`. 추가만 하고 기존 표는 바꾸지 않는다 |
| `packages/db/src/repositories/rewards.repo.ts` | 지갑 잠금, 장부 기록, 회차 열기 |
| `packages/db/src/repositories/membership.repo.ts` | 구독 상태 |
| `apps/web/src/services/rewards/` | 조회, 출석, 룰렛, 광고 보상, 회차 열기. 파일 하나에 하나씩 |
| `apps/web/src/services/membership/` | App Store 거래와 알림의 서명 확인, 상태 반영 |
| `apps/web/src/services/episode/get-playback.ts` | 켜져 있으면 `access`(열림, 미리보기 길이, 화질, 다운로드)를 담는다 |

| API | 설명 |
|---|---|
| `GET /api/rewards` | 포인트, 남은 무료 편수, 출석판, 룰렛, 광고, VIP 상태 |
| `GET /api/rewards/history` | 포인트가 들어오고 나간 내역 |
| `POST /api/rewards/attendance` | 오늘 출석 |
| `POST /api/rewards/roulette` | 오늘 룰렛 |
| `GET /api/rewards/ads/admob` | 광고사가 부르는 보상 알림 |
| `POST /api/episodes/{id}/unlock` | 무료 편수, 그다음 포인트로 연다 |
| `POST /api/membership/apple` | 앱이 산 거래를 등록한다 |
| `POST /api/membership/apple/notifications` | Apple 이 부르는 갱신, 해지, 환불 알림 |

### 앱 (`native/ios`)

| 경로 | 책임 |
|---|---|
| `Core/Models/Account/Rewards.swift` | 응답 모델 |
| `Core/Session/RewardsStore.swift` | 포인트와 VIP 상태의 유일한 답 |
| `Core/Store/` | StoreKit 2 상품, 구매, 복원 |
| `Core/Ads/RewardedAds.swift` | 광고사를 감싸는 얇은 문. 광고사가 없으면 광고 칸을 숨긴다 |
| `Features/Bonus/Components/` | VIP 카드, 지갑, 7일 출석판, 룰렛, 광고 미션. 등급은 아래로 |
| `Features/Membership/` | 월/년 고르기, 혜택, 자동 갱신 안내, 복원, 약관 |
| `Shared/Player/` | 잠긴 회차를 만나면 여는 방법 고르기 |

## 완료 조건

- [x] 같은 날 출석과 룰렛을 동시에 여러 번 불러도 한 번만 쌓인다 (통합 테스트)
- [x] 포인트가 0보다 작아지지 않는다
- [x] 위조된 광고 알림과 App Store 거래를 거절한다
- [x] 환불되면 VIP 가 꺼진다
- [x] 스위치를 끄면 재생과 앱 화면이 지금과 같다
- [x] 룰렛 결과의 분포가 표와 맞는다
- [ ] 샌드박스에서 월/년 구매, 갱신, 해지, 복원을 확인한다
