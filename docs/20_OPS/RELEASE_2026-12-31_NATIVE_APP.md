# 2026-12-31 — 네이티브 iPhone 앱, 앱이 쓰는 서버 기능

**2026-12-31 21:06(KST) 배포 완료.** 웹 SHA `741f273c89e86d709a55a7eec4cd8904dbfac880`, [이미지 빌드 52959945017](https://github.com/yoo9857/dreamcine/actions/runs/52959945017), [배포 52961390952](https://github.com/yoo9857/dreamcine/actions/runs/52961390952) 성공, `deploy_worker=false`. 직전 웹은 `a93fbb7`이고 워커와 스케줄러는 `d5f0917` 그대로다. 배포 전 덤프는 배포 계정 백업 폴더의 `aidream-before-741f273-20261231-120636.dump`이고 목록이 읽히는 것까지 확인했다. 앱은 저장소에만 있고 App Store에는 올리지 않았다.

## 바뀐 것

- **앱**: `native/ios`에 SwiftUI 앱을 더했다. 구조와 실행 방법은 `native/ios/README.md`에 있다. 웹 이미지에는 들어가지 않는다(`.dockerignore`).
- **Apple로 로그인(T20)**: `POST /api/auth/apple`, `GET /api/auth/social`. `APPLE_SIGN_IN_CLIENT_ID`가 없으면 `providers`가 비어 있고 앱에 Apple 버튼이 나오지 않는다.
- **포인트와 VIP(T21)**: `/api/rewards/*`, `/api/episodes/{id}/unlock`, `/api/membership/apple/*`. `REWARDS_ENABLED`의 기본값이 `false`라서 배포해도 로그인한 회원에게 모두 404이고(로그인하지 않으면 401 또는 404) 모든 회차가 지금처럼 열려 있다. 켜는 방법은 `docs/10_TASKS/T21_REWARDS_VIP.md`에 있다.
- **배포 절차**: `scripts/ops/deploy.sh`가 적용할 마이그레이션이 있으면 먼저 `~/backups`에 DB를 덤프하고 목록이 읽히는지 확인한다. 실패하면 DB와 웹을 건드리지 않고 멈춘다.

## 배포할 때

- 마이그레이션 `20261231010000_t21_rewards_vip`: 표 네 개, 열거형 세 개, `user.vip_until`(NULL 허용)을 더하기만 한다. 이전 웹과 워커는 새 스키마에서 그대로 돈다.
- 새 웹은 `user.vip_until`을 읽는다. 스위치가 꺼져 있어도 **마이그레이션이 웹보다 먼저**여야 한다. `deploy.sh`가 그 순서로 한다.
- 새로 꼭 넣어야 하는 환경 변수는 없다.
- 되돌릴 때는 웹만 `a93fbb7`로 되돌린다. DB는 되돌리지 않는다.

## 확인한 것

- lint, typecheck, dependency-cruiser, Prettier, 계약 검사 9개 통과. 단위 검사 2,543개 통과.
- 빈 PostgreSQL에서 DB 통합 검사 102개 통과. 아바타 2개는 이 변경 전 main에서도 실패한다. ffmpeg 검사 1개는 검사한 PC의 ffmpeg에 webp가 없어 실패한다.
- 이전 스키마를 적용한 DB에 새 마이그레이션을 얹고, 운영 빌드(standalone)를 띄워 화면 14개와 새 API를 확인했다. 재생 응답은 이전과 같고 새 API는 404다.
- 배포 스크립트는 가짜 docker로 네 경우(덤프 성공, 마이그레이션 없음, 덤프 실패, 읽을 수 없는 덤프)를 연습했다.
- 앱: 단위 검사 128개와 주요 화면 검사를 iOS 27.3 시뮬레이터에서 통과했다.
- 하지 않은 것: 전체 E2E, 실제 iPhone, 실제 Apple 로그인, 실제 구매와 광고. 전체 GitHub gate는 초기 JS 예산 초과로 이전부터 실패한다.

## 배포 뒤 확인

- `/api/ready` 전부 ok. 공개 화면 10개가 200이다.
- 최신 목록, 재생, 댓글, 검색 응답이 배포 전과 같다(검색은 `requestId`만 다르다).
- `/api/auth/social`은 `{"providers":[]}`, `/api/rewards`는 404다. 두 기능 모두 꺼져 있다.
- 공개 화면의 그림 78개를 한 번씩 받아 두었고 모두 200이다.
- 트래픽이 많은 시간(20~23시)에 배포했다. 웹 교체와 헬스 확인은 10초 안에 끝났다.
- 하지 않은 것: 운영에서 로그인한 상태의 확인, 컨테이너 로그 확인(이 PC에는 서버 접속 설정이 없다).
