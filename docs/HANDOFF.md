# 인수인계 — 2026-08-22

이어받는 사람이 **먼저 읽어야 할 한 장**이다.
전체 규칙은 `HARNESS.md`, 미해결 항목은 `_ISSUES.md`, 순서는 `INDEX.md`.

## 2027-01-01 서비스 이름 변경: ilog → 드림픽소(Dreamfixo)

- 화면, 메일, 앱에 보이는 이름은 한국어 `드림픽소`, 영어 `Dreamfixo`, 대문자 장식 `DREAMFIXO`로 쓴다. 12월 31일에 정했던 젠피소드(Genpisode)는 다른 곳이 쓰고 있어 쓰지 않는다. 공식 문의 메일은 `dreamfixo365@gmail.com`이며, 값은 `apps/web/src/content/contact.ts`에 있다.
- 사이트 주소는 `https://dreamfixo.com`이다. `ilog.info`는 더 이상 쓰지 않는다.
- **아직 옛 값인 것.** 메일 발신 주소 `noreply@ilog.info`는 dreamfixo.com을 Resend에 등록한 뒤 바꾼다. 그때까지 `ilog.info`의 메일 DNS 값을 지우지 않는다. 로고, 아이콘, 공유 그림은 새 로고가 정해지면 바꾼다.
- **바꾸지 않는 것.** 브라우저 저장 키(`ilog:*`), 스타일 이름과 파일 이름, 앱 번들 ID `kr.signpost.ilog`와 URL 스킴 `ilog://`. 바꾸면 임시 저장, 구독, 로그인이 끊긴다.
- 아래 기록의 ilog는 당시 이름이다.

## 2026-12-31 자막 편집 화면 개편, 첫 방문 무음 수정 배포 완료

- **현재 운영 웹 SHA:** `3887f0acbf3195fcfde4e6f0fc0985a0ba86beff`. 이미지 빌드 gate #292, 웹 배포 #120 성공. 웹만 배포했고 마이그레이션은 없다. 워커·스케줄러는 `2ecc037` 유지.
- 저장된 음량이 없는 브라우저에서 모든 영상이 무음으로 시작하던 오류를 고쳤다. 상세와 롤백: [릴리스 기록](20_OPS/RELEASE_2026-12-31_SUBTITLE_EDITOR.md).
- 자막 제작은 아직 쓰지 않는다. PC의 엔진은 꺼져 있고, 켜기 전까지 새 일감은 대기열에 머문다.

## 2026-12-31 문의 메일 주소 변경 배포 완료

- **당시 운영 웹 SHA:** `3bafe721cda88c6ba24ebda36e88f18b30a50fe2`. 이미지 빌드 gate #290, 웹 배포 #119 성공. 웹만 배포했고 마이그레이션은 없다. 워커·스케줄러는 `2ecc037` 유지.
- 사이트에 보이는 문의 주소를 모두 `ilogworld@gmail.com`으로 바꿨다. 값은 `apps/web/src/content/contact.ts` 한 곳에 있다. 기존 `support@ilog.info`와 `privacy@ilog.info`는 메일 서버가 수신을 거부했다. 약관 문서 버전은 `2026-12-31`이다.
- 인증·비밀번호 메일의 발신 주소는 `noreply@ilog.info` 그대로다. Gmail 주소로는 발신 도메인 인증(SPF·DKIM)을 할 수 없다.
- 문의 메일이 Gmail에 보관되므로, 처리방침 3항의 수탁 업체·국외 이전을 확정할 때 Google을 넣는다.

## 2026-12-31 약관·처리방침 가독성, 관리자 지원서 삭제 배포 완료

- **당시 운영 웹 SHA:** `7a6d0be1876cda0a8b3b940a252861f094617348`. 이미지 빌드 gate #288, 웹 배포 #118 성공. 직전 웹은 `a9869a0cc4dd640052a85dff9edb87e2c106e5e7`(gate #287, 배포 #117)이다. 워커·스케줄러는 `2ecc037` 유지. 배포 #116은 SHA 입력값이 잘못돼 첫 단계에서 멈췄고 서버에는 닿지 않았다.
- `/privacy`, `/terms`, `/unsubscribe`의 글자색을 테마 토큰으로 바꿨다. 밝은 화면의 본문 대비가 약 2:1에서 8.7:1이 됐다. 문장은 그대로이고 소제목만 더했다. 운영에서 화면 3개를 밝은·어두운 테마와 1440·820·390px로 확인했다.
- 관리자 지원서 목록에 삭제 버튼을 만들었다. 설문 답만 또는 지원서 전체를 고르고, ADMIN만 쓸 수 있으며 되돌릴 수 없다. `DELETE /api/admin/creator-applications/:id`, `…/:id/survey`. 마이그레이션 없음. 배포 전 덤프를 `before-admin-delete`로 남기고 목록이 읽히는 것을 확인했다. 임시 PostgreSQL에서 실제 삭제를 검사했고, 운영에서는 로그인한 관리자로 확인 창을 열고 취소하는 것까지만 봤다(삭제 요청 0건, 지원서 2건 그대로). 로그인하지 않은 요청은 401, 다른 출처는 403이다.

## 2026-12-31 지원 정보 처리방침·1년 자동 삭제 배포 완료

- **당시 운영 웹·워커·스케줄러 SHA:** `2ecc03795ac9f97231281b3b794d0cb4d3cb279d`. [이미지 빌드 52773151265](https://github.com/yoo9857/dreamcine/actions/runs/52773151265), [배포 52774282591](https://github.com/yoo9857/dreamcine/actions/runs/52774282591) 성공, `deploy_worker=true`. 마이그레이션 없음. 직전 워커는 `9e2b4eb`였다.
- 처리방침 1·2·4항, 공지, 지원서 동의 문구에 지원 정보와 설문의 항목·목적·1년 보관을 넣었다. `db.purge`가 마지막 제출 뒤 366일이 지난 지원서를 매일 지운다. 상세: [릴리스 기록](20_OPS/RELEASE_2026-12-31_APPLICATION_RETENTION.md).
- **예약된 DB 백업이 서버에 없다.** cron과 systemd timer를 확인했고 수동 덤프만 있다. 이 문서 아래쪽과 `10_NFR.md`, `O03_MAINTENANCE.md`의 매일 03:00 백업은 실제로 돌고 있지 않다.

## 2026-12-30 창작자 지원 화면·설문, 자막 배포 완료

- **현재 운영 웹 SHA:** `6d41b0d7bb068c158dccb0f78d7f4e9e7f0cb137`. [이미지 빌드 52758976826](https://github.com/yoo9857/dreamcine/actions/runs/52758976826), [웹 배포 52760456128](https://github.com/yoo9857/dreamcine/actions/runs/52760456128) 성공. 웹만 배포했다. 같은 날 `d8d0e7a`(지원 화면·설문·약관·메일 주소), `2604234`(자막)를 차례로 배포했고 이 SHA에 모두 들어 있다.
- 지원 화면: 안내 5개와 지원서 6단계를 한 기준으로 정리하고 선택 설문 5문항, 작품 조건, 동의 문구를 넣었다. 마이그레이션 `20261230010000_creator_application_survey`(NULL 허용 컬럼 하나). 상세와 남은 일: [릴리스 기록](20_OPS/RELEASE_2026-12-30_CREATOR_SURVEY.md). 자막: [릴리스 기록](20_OPS/RELEASE_2026-12-30_SUBTITLES.md).
- 운영 확인: `/api/ready` 전부 ok, 1440×900과 390×844에서 안내 5개·지원서 1~6단계, 페이지 오류 0건. 실제 제출과 로그인한 관리자 화면은 확인하지 않았다.
- `gate` 워크플로는 60일 무활동으로 꺼져 있던 것을 다시 켰다. main에 새로 푸시하면 진행 중인 이미지 빌드가 취소되므로, 문서 커밋도 빌드가 끝난 뒤에 올린다.

## 2026-10-12 등록 진행 안내·상단 정리 배포 완료

- **현재 운영 웹 SHA:** `4196a80369e8ddf97f6782f5f8a5cc97ab129051`. [이미지 빌드 38208019278](https://github.com/yoo9857/dreamcine/actions/runs/38208019278), [웹 배포 38208403716](https://github.com/yoo9857/dreamcine/actions/runs/38208403716) 성공. 웹만 배포하며 API·DB·권한 계약 변경이나 마이그레이션은 없다. 워커·스케줄러는 `867c36e761831f47056a903252e36b6886913a81` 유지.
- `/studio/new`: 설명 없이 비활성인 버튼 대신 작품 선택·영상 업로드/선택·제목 입력·AI 도구 선택으로 다음 행동을 표시한다. 클릭하면 필요한 위치로 이동하고 안내한다. 저장 중에는 중복 조작을 잠근다. 새 시리즈는 하단 **만들고 다음** 하나로 생성과 단계 이동을 연결한다.
- 정보 입력 상단의 제목·AI 도구 완료 표시와 바로가기, 모바일 하단의 남은 필수 입력 안내를 추가했다. PC 버튼 영역은 아래 내용을 가리지 않도록 고정을 제거했다. 단계 왕복 중 입력과 업로더, 이동 버튼/제출 버튼 DOM 분리를 유지한다.
- 후속 요청으로 중복 대시보드 복귀 링크·CREATE 표시를 제거하고 상단 패딩·제목 간격을 줄였다. 대시보드는 스튜디오 내비게이션으로 이동한다. 상세: [릴리스 기록](20_OPS/RELEASE_2026-10-12_STUDIO_GUIDANCE.md).
- 관련 Vitest **42개**, lint·TypeScript·depcruise·Prettier 통과. 저장소 시리즈 E2E의 생성 버튼 이름을 갱신했고 2개 검사 수집을 확인했다. 전체 공개·예약 E2E 실행을 의미하지 않는다. O01 Fast lane이며 기존 공유 초기 JS Bundle budget 과제는 남아 있다.
- 로컬 실제 컴포넌트 브라우저: 320·390·768·1024·1366·1440px의 세 단계, 안내 버튼과 초점 이동, 제목·AI·영상 선택 유지, 모바일 하단 버튼, 입력 폭·가로 넘침, 단계 왕복 시 저장 요청 0건 확인. PC·모바일 화면 검수. 임시 미리보기 라우트 삭제·작업용 개발 서버 종료.
- 최종 운영 브라우저 **1개 검사 통과**: 390·1440px에서 실제 새 시리즈 생성 201, 초안 저장 두 건 201/DRAFT, 안내 버튼의 초점 이동, 단계 왕복 시 저장 전 요청 0건, 도구 선택 및 직접 입력 저장 값, 완료 화면·공개 버튼, 비공개 피드 제외, 페이지 오류·가로 넘침 없음 확인. 복귀 링크·CREATE 제거와 단계 표시의 상단 위치도 확인했다. 준비 완료 자산 메타데이터를 사용하며 원본 업로드·트랜스코딩 검사는 아니다.
- 임시 QA 사용자·세션·시리즈·초안·업로드 메타데이터·자산 제거 조회 `[]`. 웹·워커·스케줄러 healthy 및 readiness 전부 ok 확인. 최종 문서 커밋은 재배포하지 않는다. 다른 환경에서는 `main`을 pull해 이어 작업한다.

## 2026-10-12 세 단계 등록 흐름 배포 완료

- **현재 운영 웹 SHA:** `63c527814f17dc44e784e2576b7fdbc58fc23d32`. [이미지 빌드 38203775048](https://github.com/yoo9857/dreamcine/actions/runs/38203775048), [웹 배포 38204174587](https://github.com/yoo9857/dreamcine/actions/runs/38204174587) 성공. 웹만 배포, 마이그레이션 없음. 워커·스케줄러는 기존 `867c36e761831f47056a903252e36b6886913a81` 유지.
- 사용자 최신 요청에 따라 `/studio/new`의 좁은 가로 세 열을 **1 작품 선택 → 2 영상 준비 → 3 정보 입력**으로 전환했다. 현재 단계에 최대 960px 작업 공간을 제공하고 완료한 단계로 돌아가 수정할 수 있다. 형식 드롭다운·AI 도구 복수 선택·기타 도구 직접 입력은 유지한다. 상세는 [등록 단계 릴리스 기록](20_OPS/RELEASE_2026-10-12_STUDIO_WIZARD.md).
- 단계별 DOM·업로더를 유지해 입력과 선택이 사라지지 않으며, 다음 단계 준비 조건·이동 초점·저장 중 이동 잠금을 적용했다. 새로고침 이후 복구를 추가한 것은 아니다. 모바일 고정 버튼과 PC sticky 버튼을 제공한다. 기존 등록 모달은 유지한다.
- 첫 운영 버전 `b9dcfbb`에서 입력 완료 후 영상 단계로 돌아갔다 다음을 누를 때 같은 DOM 버튼이 submit으로 바뀌며 초안이 자동 저장되는 문제를 QA가 발견했다. [롤백 38196859273](https://github.com/yoo9857/dreamcine/actions/runs/38196859273)으로 안정 버전 `d0c8e41` 복구 후, 이동/등록 버튼의 key·type 분리와 이동 클릭 preventDefault를 적용했다. 로컬 여섯 폭 검사와 최종 운영 검사에서 회귀가 없음을 확인했다. 자동 공개 문제는 아니다.
- 관련 Vitest **40개**, lint·TypeScript·depcruise·Prettier 통과. E2E 67개 수집. 저장소 시리즈 E2E에도 단계 왕복 시 저장 요청 0건, 명시적 등록 후 1건 검증을 추가했다. 전체 공개·예약 E2E나 전체 성능 게이트 실행 완료 주장은 아니다. O01 Fast lane.
- 로컬 실제 컴포넌트 브라우저: 320·390·768·1024·1366·1440px의 세 단계, 입력 폭, 가로 넘침, 모바일 버튼 위치, 입력·AI·영상 선택 보존, 왕복 시 저장 요청 0건 확인. 별도 같은 여섯 폭의 생성 버튼 클릭·영상 단계 진입 검사 통과. PC·모바일 스크린샷 검수.
- 최종 운영 브라우저 **1개 검사 통과**: 390·1440px, 새 시리즈 생성 201 및 기존 시리즈 선택, 뒤로/다음 값 보존, 저장 요청이 등록 전 0건·등록 후 1건, 초안 두 건 201/DRAFT, 도구만 선택 및 도구+직접 입력의 정확한 저장 값, 완료 화면·공개 버튼, 가로 넘침·페이지 오류 없음. 비공개 최신·인기 피드 제외도 확인했다.
- 준비 완료 자산 메타데이터를 사용한 검사이며 원본 업로드·트랜스코딩 검사는 아니다. QA 이미지 파일은 만들지 않았다. 임시 사용자·세션·시리즈·영상·업로드 메타데이터·자산 제거 확인(최종 조회 `[]`). 웹·워커·스케줄러 healthy, readiness 전부 ok. 임시 로컬 미리보기 라우트는 삭제했고 작업용 개발 서버도 종료했다.
- 아래 기록의 공유 초기 JS Bundle budget 과제는 남아 있으며 이번에 예산을 변경하지 않았다. 최종 문서 커밋은 재배포하지 않는다. 다른 환경에서는 `main`을 pull해 Node 22·pnpm 9.15.9로 이어 작업한다.

## 2026-10-12 형식 드롭다운·AI 도구·압축 레이아웃 배포 완료

- **현재 운영 웹 SHA:** `d0c8e41fcb806bad69ff2df62c9f8e58f699930b`. [이미지 빌드 38193611866](https://github.com/yoo9857/dreamcine/actions/runs/38193611866), [웹 배포 38193982469](https://github.com/yoo9857/dreamcine/actions/runs/38193982469) 성공. 웹만 배포, 마이그레이션 없음. 워커·스케줄러는 `867c36e761831f47056a903252e36b6886913a81` 유지.
- `/studio/new`: 여섯 형식 네이티브 드롭다운, AI 도구 11개 복수 선택 버튼과 기타 도구·설명 직접 입력, 넓은 화면의 시리즈·영상 정보·요약 가로 배치, 선택 항목 접기, 모바일 하단 고정 등록 버튼. 좁은 시리즈 목록 글자가 세로로 밀리던 부분도 운영 화면 검수 후 수정했다. 상세는 [릴리스 기록](20_OPS/RELEASE_2026-10-12_STUDIO_COMPACT.md).
- 도구 선택만으로 등록할 수 있다. 도구명과 직접 입력은 기존 `aiDisclosure` 문자열에 저장한다. 기존 자유 서술을 유지하며 별도 `aiTools` 메타데이터 변경은 없다. 공백 제목·서버 오류·잘못된 성공 응답, 저장 중 대상 변경, 모드 전환 시 초안 유실, 저장 완료 등급 표시도 보완했다.
- 관련 Vitest **41개**, lint·TypeScript·depcruise·Prettier 통과. E2E 67개 수집. 로컬 실제 컴포넌트 화면은 320·390·768·1024·1366·1440px에서 드롭다운·키보드·초안 유지·AI 선택·가로 넘침·모바일 버튼 위치 확인. O01 Fast lane이며 전체 CI·성능 게이트 통과를 의미하지 않는다.
- 최종 운영 이미지에서 별도 CSS 보정 없이 브라우저 검사 **1개 통과**: 390·1440px, 실제 시리즈 생성 201, 초안 저장 두 건 201/DRAFT, 도구 선택만 저장 및 도구+직접 입력의 정확한 응답 값, 완료 화면, 좁은 목록 글자 폭·한 줄 보조 정보, 가로 넘침·페이지 오류 없음. 비공개 최신·인기 피드 제외도 확인했다.
- QA 준비 완료 자산의 메타데이터만 만들었다. 원본 업로드·트랜스코딩을 검사한 것은 아니며 QA 이미지 파일은 생성하지 않았다. 임시 사용자·세션·시리즈·영상·업로드 메타데이터·자산 제거 확인(최종 조회 `[]`). readiness DB·Redis·스토리지·큐·메일 전부 ok, 웹 healthy.
- 아래에 기록된 공유 초기 JS의 Bundle budget 초과 과제는 남아 있다. 이번에 예산 변경이나 전체 성능 게이트 재실행은 하지 않았다.
- 최종 인수인계 커밋은 문서뿐이며 재배포하지 않는다. 저장소 HEAD와 운영 이미지 SHA는 다를 수 있다. 다른 환경에서는 `main`을 pull하고 Node 22·pnpm 9.15.9로 이어 작업한다. 임시 QA 자료·환경파일·키·의존성·빌드 산출물은 Git에서 제외한다.

## 2026-10-12 시리즈 등록 한 페이지·댓글 개선 배포 완료

- **현재 운영 웹 SHA:** `f8dab5c7a6d5e8a9153d23fa3909dadba594f84b`. [이미지 빌드 38189375669](https://github.com/yoo9857/dreamcine/actions/runs/38189375669), [웹 배포 38189749943](https://github.com/yoo9857/dreamcine/actions/runs/38189749943) 성공. `deploy_worker=false`, 마이그레이션 없음. 워커·스케줄러는 기존 `867c36e761831f47056a903252e36b6886913a81`을 유지한다.
- `/studio/new`: 단계 화면 이동을 없애고 시리즈 선택·생성, 영상 업로드·선택, 상세 입력, 준비 상태와 초안 등록을 한 페이지에 배치했다. 저장 후 공개·관리·다음 등록으로 연결한다. 선택 변경 시 업로더와 영상 입력 유지, 오류 시 입력 보존 및 중복 제출 잠금을 포함한다. 상세는 [등록 릴리스 기록](20_OPS/RELEASE_2026-10-12_STUDIO_REGISTRATION.md).
- 공개 피드의 기존 visibility 누락도 수정했다. 최신·인기·팔로잉 모두 영상 및 시리즈 PUBLIC 조건을 적용하고 캐시 키를 `feed:v2:*`로 변경했다. 이는 공개 피드에 대한 수정이며 전체 접근 권한 감사 완료를 의미하지 않는다.
- 댓글 개선 커밋 `1c0f09d143dd5758f6cba7c61724bdd85a94a6c0`도 포함한다. 작성·답글·수정·삭제·신고, 부모/답글 페이지 이동, 오류·로그인·비활성화 안내를 정리했다. 상세는 [댓글 릴리스 기록](20_OPS/RELEASE_2026-10-12_COMMENTS.md).
- 검사: 등록·피드 관련 Vitest 39개 통과, 댓글 관련 33개 통과. lint·TypeScript·depcruise·Prettier, E2E 67개 수집, OpenAPI·오류 카탈로그 검사 통과. O01 Fast lane을 사용했으며 전체 CI 통과 주장이 아니다.
- 운영 브라우저: 등록 1개 검사에서 390·1440px 새 시리즈 생성 201, 실제 초안 저장 201/DRAFT 두 건, 완료 화면·공개 버튼, 비공개 최신/인기 피드 제외, 가로 넘침·페이지 오류 없음을 확인했다. 준비 완료 자산을 DB에 만든 검사이므로 원본 업로드·트랜스코딩 검사는 아니다. QA 자산의 이미지 파일은 생성하지 않았다. 로컬 실제 컴포넌트 화면은 320·390·768·1440px에서 확인했다.
- 댓글 운영 브라우저 1개 검사도 실제 등록·답글·수정·삭제와 커서 순회 통과. 모든 임시 QA 사용자·세션·시리즈·댓글·업로드 메타데이터·자산 제거 확인(최종 조회 `[]`). 실제 사용자에게 테스트 알림을 보내지 않았다. readiness의 DB·Redis·스토리지·큐·메일 전부 ok, 컨테이너 healthy.
- 첫 등록 자동화는 숨겨진 라디오를 직접 클릭해 시간 초과했다. 사용자에게 보이는 카드 라벨을 누르도록 수정 후 통과했다. 저장소의 시리즈 E2E도 같은 방식으로 수정했다. 전체 시리즈 공개·예약 E2E는 이번에 실행하지 않았고 수집·정적 검사만 수행했다.
- **남은 성능 과제:** 이전 SHA `9fe4330`의 [정기 gate 38176296954](https://github.com/yoo9857/dreamcine/actions/runs/38176296954)는 Bundle budget에서 실패했다. 200KB gzip 예산에 검색 219.3KB, 재생 210.8KB, 홈 203.8KB 등 여러 경로가 초과했다. 이번 릴리스에서 전체 성능 게이트를 재실행하거나 예산을 변경하지 않았다. 다음 작업은 공유 초기 JS 분리 후 `corepack pnpm perf:bundle` 재검증이다.
- 이 인수인계 커밋은 문서와 E2E 선택자만 바꾼다. 다시 배포하지 않으므로 저장소 HEAD와 운영 이미지 SHA가 다르다. 다른 환경에서는 `main`을 pull하고 Node 22·pnpm 9.15.9로 이어서 작업한다. `.env`·키·의존성·빌드·임시 QA 파일은 Git에 없다.

## 2026-10-12 검색·재생·홈 탐색 개선 및 작업 이동 준비 완료

- 먼저 [최신 인수인계](HANDOFF_2026-10-12_SEARCH_WATCH_BROWSE.md)를 읽는다.
- 최종 운영 웹은 `9fe4330fd23e26d4d6867359cb996383bce77866`. 이미지 빌드 `38152667711`, 웹 배포 `38153146346` 성공. 마이그레이션 없음.
- 검색 카드/레이아웃, 영상 프레임·작품 정보, 홈의 중간 홍보 로딩 화면, 실제 목록으로 이어지는 “모두 보기”, 정렬/형식 URL 복원, 로고 로딩 지연을 수정했다.
- 최종 브라우저 검사 17개 및 별도 운영 로그인 홈 검사 1개 통과. 로컬 전용 홈 이동 검사는 운영 묶음에서 생략하고 별도 운영 로그인 검사로 확인했다. 임시 QA 계정·세션 제거 완료. readiness 전부 정상.
- 사용자가 다른 환경에서 작업하도록 모든 자료를 Git에 올리도록 요청했다. 이전에 제외하던 루트 디자인 이미지·캐러셀·영상도 이번에 보존한다. 환경파일·키·빌드/의존성·임시 실행 자료는 올리지 않는다.
- 이번 마무리 커밋은 자료·문서 보존용이며 운영 앱을 재배포하지 않는다. 저장소 HEAD와 실제 운영 이미지 SHA가 다른 것은 정상이다.

## 2026-10-07 공지 문구 배포 완료

- 운영 웹 SHA `c1bd5d5c6f3bdb1166c7c43842f3b8a445e3f947`. 이미지 run `37596206633` 성공
  (gate 잡은 건너뜀, Fast lane, 웹만 빌드). `deploy.yml` run `37596809039`,
  `deploy_worker=false`. 마이그레이션 없음.
- `/notices` 고정 공지 제목은 “크리에이터 등급과 고객 상담을 업데이트했습니다”.
  기존 id `2026-10-07-qa-chat` 은 유지했다. 프로필 등급 배지, 점수 항목, 고객 상담 안내를 적었다.
- 운영 확인: `/api/ready` 의 DB·Redis·스토리지·큐·메일 ok. `https://ilog.info/notices` 200,
  새 제목이 본문에 있다.
- 로컬 검사: 커밋 훅의 lint·typecheck·depcruise·format. 전체 게이트·E2E는 돌리지 않았다.
- 이 인수인계 커밋은 문서뿐이다. 웹 이미지를 다시 배포하지 않는다.

## 2026-10-07 크리에이터 등급 안내·내 등급 화면·상담 답변 배포 완료

- 운영 웹 SHA `28868dc4b1a1f9e03864dae80bfc0efa7383434f`. 이미지 run `37578124974` 성공
  (gate 잡은 건너뜀, Fast lane). `deploy.yml` run `37579255472`, `deploy_worker=false`.
  같은 배포에 상담 라우팅 커밋 `af82b88`(별도 작업)이 함께 나갔다.
- 마이그레이션 `20261007010000_comment_user_index` 적용 — `comment(user_id)` 인덱스 추가만.
- 계정 메뉴 `ILOG MEMBERSHIP` 의 `?` 안내, `내 등급` 메뉴, `/account/tier`, 상담
  `creator-tier` 항목. 화면은 **읽기 전용**이다. 적용 등급과 실시간 산정 점수를 나눠
  보여준다. 상세는 `10_TASKS/T16_ROLE_TIERS.md` §7.
- **선행 과제:** `tier.reevaluate` 배치가 없어 모든 회원 등급이 백필 값에 머문다. 화면은
  "다음 정기 평가에서 반영" 으로 안내한다. T16 §8 의 배치가 다음 작업이다.
- 운영 확인: `/api/ready` 전부 ok. `/account/tier` 비로그인 → 로그인 307,
  `/tier-preview` 404(운영 차단). 상담 "내 등급은 어떻게 올려요?"·"브론즈가 뭐예요?" →
  등급 안내 + `/account/tier`, "관람 등급" 은 등급 안내로 가지 않음.
  로그인 상태의 팝업·등급 화면은 운영 브라우저로 확인하지 않았다.
- 로컬 검사: 관련 Vitest 136개, gate:s2(lint·typecheck·depcruise·format),
  gate:contract 9종(마이그레이션 drift 0). 전체 게이트·E2E는 돌리지 않았다.

## 2026-10-06 Higgsfield 페스티벌 영상·스튜디오 색 배포 완료

- 운영 웹 SHA `62c8aaba7bf26a0cb54ead193c3118d7936f69af`. 이미지 run `37456736513` 성공.
  `deploy.yml` run `37458288640`, `deploy_worker=false`. 마이그레이션 없음.
- 같은 push에 커밋이 두 개라 얕은 checkout이 비교 기준을 못 봐 워커 이미지도 같이
  빌드됐다. 서버 워커·스케줄러는 재시작하지 않았다.
- `/works` 롱폼 맨 위, 피드 카드 위에 Higgsfield Global Film Festival 두 편을 둔다.
  THREAD(pandaproduction, 5:44), Borrowed Wounds(jeffzambrano, 14:30). 재생을 누르기
  전에는 포스터만 보이고, 누르면 `cdn.higgsfield.ai` HLS만 받는다. 수 GB 원본 mp4는
  넣지 않았다. 피드의 `N LOADED`에는 세지 않는다. SHORT FORM이면 롱폼과 함께 숨긴다.
- CSP: `img-src`에 Higgsfield 포스터 호스트와 HLS 호스트, `media-src`·`connect-src`에
  `https://cdn.higgsfield.ai`.
- 스튜디오는 라이트 테마를 따라가지 않고 공개 페이지와 같은 어두운 청록·빨강으로 고정.
  테마 토글은 스튜디오에서 숨긴다. 로그인 화면의 운영 확인은 이번 배포에서 하지 않았다.
- 운영 확인: `/api/health` 200, `/api/ready`의 DB·Redis·스토리지·큐·메일 ok.
  `/works`에 두 제목과 HLS 주소가 있다. 운영 브라우저에서 Borrowed Wounds 재생 시
  포스터 버튼이 사라지고 master·480p·init·m4s가 받아졌다. 콘솔 오류 없음.
- 로컬 검사: 작품 목록 3, CSP 3, 커밋 훅의 lint·typecheck·depcruise·format.
  push의 gate 잡은 건너뛰었다(Fast lane). 전체 게이트는 돌리지 않았다.
- 이 인수인계 커밋은 문서뿐이다. 웹 이미지를 다시 배포하지 않는다.
- 커밋하지 않은 로컬 파일: `BUG.jpg`, `BUG.png`, `BUG2.png`, 포스터용 이미지 폴더.
  저장소에 넣지 않는다.

## 2026-10-06 메시지(T18)·알림 팝업·공지사항·작가 페이지 배포 완료

- 운영 웹 SHA `0dc1e5ec77aa05d04a01a1cf16676c1cbd29c238`, `deploy.yml` 실행 `37436323840`,
  `deploy_worker=false`. 마이그레이션 `20261006030000_t18_direct_messages` 적용(추가만:
  `DmPolicy`, `user.dm_policy` 기본값, `conversation`, `direct_message`). 배포 직전 수동 DB
  백업은 하지 않았다 — 일간 03:00 백업에 의존했고, 실패 시 구 코드가 새 테이블을 무시한다.
- 기능:
  - 1:1 메시지(ISS-023): 독자→작가, 작가 답장, `모두/팔로워만/받지 않음`, 4초 대화 갱신,
    30초 배지.
  - 알림은 상단 바 LIVE 왼쪽 종 버튼 팝업이 됐고, `/notifications`는 전체 이력이다.
  - 왼쪽 메뉴의 알람 자리는 공지사항 `/notices`다. 내용은 `src/content/notices.ts`에서
    관리한다.
  - 작가 페이지를 어두운 셸로 재구성했다.
  - 개인정보 처리방침에 메시지 항목을 넣고 `PRIVACY_VERSION`을 2026-10-06으로 올렸다.
- 운영 확인: `/api/ready` 전부 ok. `/`, `/works`, `/notices`, `/privacy`, 작가 페이지는 200이다.
  `/messages`는 비로그인 시 스트리밍 리다이렉트(`NEXT_REDIRECT` → `/login?next=/messages`)로
  넘어간다. 메시지 API는 비로그인 시 `E_AUTH_REQUIRED`를 돌려준다.
- 전체 게이트(`37434526344`) 결과:
  - 동작 테스트 2,025/2,025가 통과했다. 새 메시지 통합 테스트를 포함하고, 실제 Postgres를
    썼다.
  - 정적, 계약, 번들 예산, 마이그레이션 검사를 통과했다.
  - **유일한 실패는 `packages/db/src` 커버리지 56.8% < 70%**다. 이 부채는 기존 것이다.
    `message.repo.ts`는 94.9%다.
  - 0~16%인 저장소: account-deletion, admin-dashboard, admin-operations, studio,
    maintenance, metadata, notification, creator-application. 다음 작업으로 통합 테스트를
    채워야 전체 게이트가 초록이 된다.
- 이번에 되살린 게이트(8/27 이후 한 번도 끝까지 돌지 못했다):
  - `minio/minio`·`minio/mc`의 Docker Hub pull이 거부됐다. dev compose를 Bitnami
    레거시(같은 릴리스, uid 1001, `/bitnami/minio/data`)로 바꿨다. 로컬 개발 MinIO 볼륨
    경로도 바뀌었다.
  - `/signup` 초기 JS가 201.4KB로 예산을 넘었다. `Checkbox`를 네이티브 입력으로 바꿔
    199.5KB가 됐다. 여유가 0.5KB라 다음 후보는 Radix `Select`다.
  - 동의 이력 정렬 테스트가 알파벳순을 기대했다. Postgres enum 선언 순서로 고쳤다.
- 관찰: 루트 `tsc -b`가 `apps/web`·`packages/db`의 타입 오류를 놓친 적이 있다(증분 정보).
  패키지별 `tsc --noEmit -p`를 같이 돌렸다.

## 2026-10-06 전체 화면 재생·스튜디오 생성 흐름 수정 배포 완료

- 운영 웹 SHA는 `e8f353ef67ea5383897fe886ae0887fedc12c7e2`다. `deploy.yml` 실행
  `37405292060`으로 반영했고 `deploy_worker=false`(웹만 교체)다. 신규 마이그레이션은 없다.
- 전체 화면(`7572359`): `/watch`의 `.watch-player-shell video { max-height: 484px }`가
  전체 화면에서도 걸려 영상이 화면 위쪽 484px 띠에만 그려졌다. `player.css`에서 전체 화면일
  때 감싸는 틀의 최대 크기와 모서리를 해제한다. 운영 CSS 번들에 규칙이 실린 것을 확인했다.
- 생성 흐름(`e8f353e`):
  - 업로드 중 다른 단계로 가면 `<Uploader>`가 떼어지며 use-upload 정리 함수가 전송을 끊었다.
    한 번 연 업로더는 숨기기만 하고 붙여 둔다.
  - 흐름 안에서 만든 시리즈가 1단계 목록에 없어 중복 생성을 유도했다. 목록 맨 위에 더한다.
  - `CreateSeriesForm`이 네트워크 오류·비 JSON 응답에서 "만드는 중…"에 멈췄다. 오류를
    표시하고 버튼을 되살린다.
- 배포 전후 `/api/ready`의 DB·Redis·스토리지·큐·메일이 모두 `ok`다. `/`, `/works`, `/login`은
  200, `/studio/new`는 비로그인 307(로그인 리다이렉트)이다.
- 생략한 검사(Fast lane): DB·Redis 통합 테스트 12개 파일(로컬에 Docker 없음), E2E, 브라우저에서
  전체 화면·업로드 단계 이동 수동 확인. 로컬 lint·typecheck·depcruise·format과 단위 테스트
  1,788개는 통과했다. 9/17 `4cad157`까지는 이미 운영에 배포되어 있었다(`35199501328`).
- 남은 항목:
  - `e2e/series-episode.e2e.ts:79-107`이 새 생성 흐름과 맞지 않는다.
  - 큐 `defaultJobOptions`가 없고, `scheduler-retention.test.ts`는 소스 문자열만 검사한다.
  - `REMOVE_ON_FAIL`에 개수 상한이 없다.
  - `O05_INCIDENT.md:147`·`T01_INFRA_DOCKER.md:225`가 Redis 정책을 `allkeys-lru`로 적고
    있지만, 실제 설정은 `noeviction`이다.
  - 업로더 문구에 "작품"이 남아 있다.

## 2026-09-17 운영 장애 — Redis maxmemory 도달로 트랜스코딩 중단

- 증상: 업로드는 되는데 변환이 시작되지 않았다. 워커 로그가
  `OOM command not allowed when used memory > 'maxmemory'` 로 도배됐고
  `video.transcode` 큐는 wait·active·failed 모두 0이었다 — 잡이 등록조차
  되지 못했다. 에셋 `cmu55j3fs0003nm01aly9pa4n` 이 PENDING 에 묶였다.
- 원인: `apps/worker/src/scheduler.ts` 의 `upsertJobScheduler` 잡 템플릿이
  `opts.removeOnComplete` 를 넘기지 않았다. 1회성 발행 경로인
  `packages/queue/src/enqueue.ts` 는 `{ age: 3600, count: 1000 }` 으로 제대로
  넣고 있어 이 누락이 드러나지 않았다. 1분 주기 반복 잡 두 개가 2주간 완료
  기록을 하나도 지우지 않고 쌓았다: `episode.publishScheduled` 28,692건,
  `counter.flush` 28,690건 등 총 66,596건. Redis 가 96MB 상한에 닿았고
  `noeviction` 정책이 그 시점부터 **모든 큐 쓰기를 거부**했다.
- 조치: `completed` 정렬집합에 실제로 등록된 잡만 골라 해시와 집합을 제거했다.
  대기·진행·실패 잡과 스케줄러 정의는 건드리지 않았다. 키 66,682 → 79개,
  메모리 96.39MB → 8.40MB. `asset.recoverStuck`(5분 주기, PENDING 10분 경과
  기준)가 묶여 있던 에셋을 자동으로 다시 큐에 넣어 READY 로 끝났다.
- 재발 방지: 보존 정책을 `@aidream/queue` 의 `SCHEDULED_JOB_OPTS` 한 곳에서
  정의하고 반복 잡 8개 전부에 실었다. `scheduler-retention.test.ts` 가
  `upsertJobScheduler` 호출마다 정책이 실렸는지 소스에서 검사한다 — 정책을
  하나 빼고 돌려 실제로 실패하는 것을 확인했다.
- 배포 완료: SHA `0120fe4` 로 웹·워커·스케줄러를 모두 교체했다
  (`deploy_worker=true`). 용량 상한(T0=96MB)은 그대로 두었다 — 호스트 RAM 이
  1.9GB 다.
- 배포 후 검증: `counter.flush` 의 completed 기록을 4분 간격으로 추적해
  29 → 61 까지 분당 1건씩 오른 뒤 **60~61 에서 평형**에 드는 것을 확인했다
  (16:08~17:00). `age: 3600` 과 분당 1회 주기가 만나는 예측값과 같다. 전체 키도
  241 → 237 로 돌아섰다. 수정 전이라면 같은 자리에서 2주간 28,690건까지 갔다.

## 2026-09-17 /works 숏폼 분류 수정 배포 완료

- 운영 웹 SHA는 `7cbd6ea33bd6af0e7cfec40d676424940c799a58`다. `deploy.yml` 실행
  `35187559045`로 반영했고 `deploy_worker=false`(웹만 교체)다. 신규 마이그레이션은 없다.
- `/works`가 `series.workType`만 보고 형식을 나눠 숏폼 레일이 항상 비어 있었다.
  `workType`은 기본값이 `SERIES`라 업로더가 형식 선택을 건너뛰면 세로 영상도 롱폼으로
  들어갔다. 공개된 6편 중 `SHORT_FORM`으로 지정된 작품은 0건이었다.
- 원본 영상 비율을 판정에 추가했다. `video_asset.width/height`를 피드·검색 쿼리에서
  함께 읽어 `FeedItem.aspectRatio`로 노출하고, `@aidream/core`의 `isShortFormWork`가
  명시적 `SHORT_FORM`을 우선하되 나머지는 세로 영상(비율 < 1)을 숏폼으로 본다.
  재생시간은 판정에 쓰지 않는다 — 짧은 롱폼이 잘못 분류되던 원인이다.
- 배포 후 `/api/ready`의 DB·Redis·스토리지·큐·메일이 모두 `ok`다. `/works`는 숏폼 1건,
  롱폼 5건으로 렌더링된다. 세로 광고 `lip balm`(비율 0.563)이 숏폼으로 올라갔고,
  23초 가로 영상 `fight`는 롱폼에 남아 재생시간 오분류가 없음을 확인했다.
- 공개 에피소드 6편 모두 `aspectRatio`가 채워져 있어 치수 백필은 필요 없다. 워커가
  에셋을 `READY`로 바꾸는 `finalize()`에서 `width`/`height`를 함께 기록하기 때문이다.
- 직전 `60f509b`에서 깨져 있던 CI 게이트는 `feed.schema.test.ts`의 낡은 기대값이
  원인이었다. 이번 커밋에서 수정했고 `7cbd6ea` 게이트는 초록이다.

## 2026-08-27 개발 기간 Fast lane 결정

- 출시 후보를 고정하기 전까지 전체 CI gate를 일반 배포의 선행 조건으로 기다리지 않는다.
- 기본 흐름은 관련 로컬 테스트·정적 검사 → `main` push → 서버 fetch/pull 및 웹 반영 →
  `/api/ready`·대상 화면·컨테이너 health 확인이다.
- 웹 변경은 `DEPLOY_WORKER=0`으로 웹만 교체한다. 이미지 잡은 패키징 수단이며 전체 CI
  통과로 기록하지 않는다.
- 인증·권한·개인정보·DB 파괴 변경·인프라·워커는 축소 검증 대상이 아니다. 생략한 검사는
  인수인계에 남긴다.
- 운영 상세와 서버 직접 빌드의 자원 안전 조건은 `20_OPS/O01_DEPLOY.md` §1-0을 따른다.
- 전체 CI 필수화는 출시 후보(RC) 고정 또는 사용자의 별도 지시 때 다시 활성화한다.

## 2026-08-27 가입·이메일 인증 UX 최신 배포

- 운영 웹 SHA는 `fbacf6bb912eafae8e4c061e991b3e3c7575efcd`다.
- 가입은 계정 → 프로필 → 이용 설정 3단계이며, 국가 아래에 필수/선택 동의를 함께 둔다.
- 이메일은 한 줄만 입력하고 예시 전용 도메인은 거부한다.
- 인증 성공은 가입 탭과 인증 탭 모두 자동으로 로그인 화면으로 이어지며, 만료 링크는
  같은 인증 화면에서 재발송할 수 있다.

## 2026-08-27 가입·동의·연령 제한 운영 배포 완료

- OAuth 없이 자체 이메일 가입과 가입 후 인증 링크 방식을 유지했다.
- 가입 프로필·동의 저장에 이어 정책 문서, 계정 동의 관리, 마케팅 후보 필터,
  서명 수신거부 링크, 발송 직전 재검사, 저장 생년월일 기반 A19 판정을 연결했다.
- 운영 웹 이미지는 `3b09e21fa11c02884f6e9dd02c127aadb3284660`, 워커 이미지는
  `1b8ca3a1b8030a04418be8aa4bf935aff693f6cb`다. 신규 마이그레이션 3개가 적용됐고
  실패 마이그레이션은 0개다.
- `/`, `/signup`, `/terms`, `/privacy`, `/unsubscribe`, `/api/health`, `/api/ready`가
  외부에서 모두 200이며 readiness의 DB·Redis·스토리지·큐·메일 검사가 모두 `ok`다.
- 웹·워커·스케줄러·PostgreSQL·Redis는 모두 healthy다. T0/T1 워커 실행 조건 누락을
  수정했고 Redis 큐 정책은 BullMQ 권고에 맞춰 `noeviction`으로 바꿨다.
- 서버 SMTP는 Resend 대체 TLS 포트 2465로 실제 인증 검증을 통과했다. GHCR pull
  자격증명은 `deploy` 사용자에 권한 600으로 저장돼 있다. 비밀값은 저장소에 없다.
- 미인증 계정이 비밀번호 로그인과 기존 세션을 사용할 수 있던 결함을 수정했다.
  Credentials 로그인과 세션 조회가 모두 `emailVerified`를 요구하며 OAuth 공급자는 없다.
- 자세한 검증 결과와 남은 비출시 항목은
  `HANDOFF_2026-08-27_SIGNUP_CONSENT.md` 및
  `10_TASKS/T17_SIGNUP_CONSENT_COMPLETION.md`를 먼저 읽는다.

## 2026-08-26 공개 랜딩 라우트 기준

- 비회원 공개 랜딩의 정식 경로는 **`/` 하나뿐**이다.
- 검수용·캠페인용 랜딩을 별도 라우트로 복제하지 말고, `/`의
  `GuestLanding` 섹션으로 통합한다.
- 피드 DB·Redis가 잠시 사용 불가능해도 히어로·제품 소개·CTA·푸터는
  계속 렌더링해야 한다. 동적 Coverflow만 데이터가 없으면 생략한다.

## 2026-08-26 광고형 멤버십 연동 기준

- 공개 랜딩 푸터의 **광고형 멤버십** 링크는 `/ads-plan`으로 연결한다.
- `/ads-plan`에서 선택한 `plan=ads-standard`, `lang`, `market`, 이메일은
  회원가입 → 이메일 인증 → 로그인까지 허용 목록으로 검증해 보존한다.
- 인증 또는 로그인 완료 후에는 `/ads-plan?...#join`으로 돌아오며, 외부 URL을
  `next`에 넣을 수 없도록 로컬 경로만 허용한다.
- 현재 구현 범위는 **요금제 안내와 가입 의향 전달**까지다. 결제 승인, 웹훅,
  구독 상태 저장, 변경·해지는 아직 구현되지 않았다. 결제사를 정하고 가맹점 키와
  웹훅 비밀키를 준비하기 전에는 결제 완료나 멤버십 활성화를 구현된 것으로 표시하지 않는다.

## 2026-08-26 크리에이터 모집 경로 기준

- ilog의 브랜드 소개와 세계관을 보여주는 정식 경로는 `/about`이다. Kintaro에서
  참고한 인물 이미지 레일, 번호형 편집 섹션, 움직이는 문장, 작품 프레임 보드와
  로드맵형 구도는 이 About 페이지에만 사용한다.
- 공개 크리에이터 모집·신청의 정식 경로는 `/creator-apply`다. 공개 랜딩 `/`을
  복제한 두 번째 랜딩이 아니라, 모집 안내와 실제 지원 접수를 담당하는 기능 페이지다.
- 지원서는 `POST /api/creator-applications`에서 검증하고 `creator_application`에 저장한다.
  동일 이메일과 모집 라운드의 재제출은 중복 생성하지 않고 최신 내용으로 갱신한다.
- 공개 접수 API는 IP 기준 하루 5회로 제한하며, 개인정보 동의 없이 저장하지 않는다.
- `/creator-apply`는 모집 분야·절차·기준·지원 폼에 집중한다. About의 브랜드 서사를
  이 경로에 다시 복제하지 않는다.

## 2026-08-25 T09/S3 성능 게이트·운영 배포 완료

- 기존 T09 구현에서 빠져 있던 20개 동일 정렬키 커서, `isLiked` 단일 배치 조회,
  1,000건 API p95, 3종 피드 `EXPLAIN ANALYZE` 검증을 추가했다.
- 피드 정렬과 커서 조건을 완전히 지원하도록 episode 인덱스를
  `(status, published_at DESC, id DESC)`와 `(status, rank_score DESC, id DESC)`로 교체했다.
- CI `32847439087`에서 전체 gate, Playwright 27개, Lighthouse와 이미지 게시가 통과했다.
  운영 배포 `32848683658`로 SHA `e2fc74a6a976956e1e7c525bcefd398ad4e57663`을 반영했다.
- 외부 홈·health·ready·popular/latest 피드가 모두 200이고 readiness 의존성도 모두 `ok`다.
- T08·T09는 S3 완료다. 다음 작업은 T10/S3의 남은 팬아웃 2,500명 3배치,
  알림 생성 단일 관문, 낙관 UI 수동 항목을 자동 검증으로 닫는 것이다.

## 2026-08-25 T12/S3 운영 배포 인수인계

- T12 신고·심사·계정 정지 구현과 운영 배포를 완료했다. 신고 자동 우선순위·숨김,
  기각 복원, 대상별 실제 미리보기, 동시 심사 방어, 권한 경계, 감사 로그,
  사용자 정지 시 세션·콘텐츠·진행 업로드 일괄 차단이 포함된다.
- 계정 정지 검증은 서로 다른 브라우저 컨텍스트 2개에 각각 활성 세션을 만든 뒤
  관리자가 사용자를 정지하고 두 요청이 모두 즉시 401이 되는 Playwright 시나리오로
  자동화했다.
- 최종 구현 SHA는 `4be0d3fddee1d41d8fd480534550ecbbcfbd7b9c`이다.
  GitHub Actions `32842735110`에서 gate와 웹·워커 이미지 게시가 모두 통과했고,
  배포 실행 `32843982847`로 동일 SHA를 운영에 반영했다.
- 배포 후 `https://ilog.info/`, `/api/health`, `/api/ready`는 200이며 DB·Redis·스토리지·큐가
  모두 `ok`다. 비인증 `/api/admin/reports`는 401이다. `pnpm sss:remaining`은 `TOTAL=0`이다.
- 모바일은 ISS-018 결정대로 Expo가 아닌 bare React Native CLI 기반의 Android·iOS
  크로스플랫폼 구조를 유지한다. 다음 개발 단계에서도 웹 전용 API를 UI에 직접 결합하지
  말고 공용 core/계약과 플랫폼 어댑터 경계를 지킨다.
- 다음 개발 세션은 `T13 PWA_PHASE2 / S1 Spec 확인`이다.

## 2026-08-25 T11/S3 최신 인수인계

- T11 관측성 자동화 구현을 완료했다. 구조적 로그, HTTP·잡 메트릭, `/api/metrics`,
  readiness 의존성 점검, Prometheus·Alertmanager·Grafana 구성, 알럿 규칙·대시보드 3개,
  로그 로테이션과 관측성 계약 게이트가 포함된다.
- 최초 CI `32827323032`는 Prometheus 이미지의 기본 엔트리포인트에 `promtool`을 인자로
  잘못 전달해 실패했다. `2898e98`에서 `--entrypoint promtool`로 고치고 같은 회귀를
  `contract:observability`가 차단하게 했다.
- 다음 CI에서 모바일 LCP가 2,643ms로 2,500ms 예산을 143ms 초과했다. 예산을 완화하지
  않고 홈 피드 조회를 React Suspense 스트리밍 경계로 분리해 제목을 먼저 페인트하도록
  `d5d26b7`에서 개선했다.
- GitHub Actions `32834309607`의 gate job에서 프로덕션 빌드, L1 정적 검사, L2 계약 검사,
  L3 단위·통합·Playwright 24개, promtool 및 Lighthouse 모바일 예산이 모두 통과했다.
  로컬은 Docker 런타임 부재로 Testcontainers만 실행할 수 없었고, 단위 테스트 1,285개와
  표적 피드 테스트 9개는 통과했다.
- 운영에서 남은 수동 검증은 대시보드 실제 데이터 표시, 알럿 강제 발화·수신, 운영 로그의
  시크릿 0건, requestId의 web→worker 종단 추적이다. 자동화 S3 완료와 별도로 배포 후
  수행해야 하며 완료로 표시하지 않았다.
- 다음 개발 세션은 `T12 MODERATION / S1 Spec 확인`이다. `ISS-017` 권장안이 사용자
  승인되어 `Report.priorityFlag`와 `Report.autoHidden`을 추가하는 방향으로 확정됐다.

## 2026-08-25 T09/S3 배포 인수인계

- T09 피드·랭킹·검색·태그 구현을 완료했다. 인기·최신·팔로잉 피드, 서명 커서,
  차단·좋아요 일괄 처리, Redis 장애 우회, 검색·태그 API, 랭킹 worker/scheduler,
  SSR 첫 페이지와 400px 선행 무한 스크롤, OpenAPI 및 회귀 테스트가 포함된다.
- `NotImplementedError('T09:...')` 잔존 수는 0이며 OpenAPI·Prisma 등 계약 게이트는
  통과했다. 표적 단위·서비스·워커·컴포넌트 테스트 37개도 통과했다.
- 로컬 장비에는 Docker CLI가 없고 자원 고갈 요청이 있어 Testcontainers 전체 통합,
  1,000건 p95 및 Lighthouse 최종 판정은 GitHub Actions/Linux에서 수행한다. 이 결과가
  초록이 되기 전까지 `docs/INDEX.md`의 T09 S3 체크는 완료로 바꾸지 않는다.
- 운영 마스터 계정 `devoh@signpost.kr`은 최고 권한인 `ADMIN`, 활성·이메일 인증 상태이며
  실제 Auth.js 로그인을 확인했다. 비밀번호는 보안상 저장소 문서에 기록하지 않는다.
- 다음 작업은 GitHub Actions 결과와 운영 `/api/health`, `/api/ready`, 마스터 로그인을
  확인한 뒤 T09 S3를 닫고 T10으로 진행하는 것이다.

## 2026-08-25 T08/S3 최신 인수인계

- T08 시리즈·에피소드·공개예약 구현을 완료했다. 상태기계, 슬러그·태그 규칙,
  repository 트랜잭션, REST API, 예약공개 scheduler/worker, 미디어 삭제 잡, 공개·스튜디오
  화면, OpenAPI, US-02·US-08 E2E가 포함된다.
- `pnpm sss:remaining` 결과는 `TOTAL=0`이다. T08 단위·서비스·워커·UI 표적 테스트와
  상태 전이·스케줄러 이중 실행 검증이 모두 통과했다.
- GitHub Actions 실행 `32795187406`에서 Node 22 프로덕션 빌드, Prisma 마이그레이션,
  L1 정적 검사, L2 계약 검사, L3 동작 검사와 Playwright E2E 22개가 모두 통과했다.
- 누적 Prisma 마이그레이션을 허용하면서 각 `migration.sql`의 존재·비어 있지 않음을
  검사하도록 초기 T02 계약 검사기를 확장했다.
- 로컬 Windows에는 Docker CLI가 없고 standalone symlink 권한도 없어 컨테이너 통합
  스위트와 최종 빌드는 Linux CI 결과를 정식 검증 근거로 사용했다.
- T08/S3는 완료됐다. 다음 개발 세션은 한 세션 한 단계 규칙에 따라
  `T09 FEED_RANKING / S1 Spec 확인`부터 시작한다.

## 2026-08-24 T07/S3 최신 인수인계

- 현재 브랜치/원격: `main`, 최신 구현 커밋 `80893c9`까지 `origin/main` 푸시 완료.
- T07 구현: HLS/Safari 재생, 오류 복구, 키보드 컨트롤, 화질 선택, 이어보기, 30초 조회수, 연령 확인 쿠키, 4개 API 라우트, 시청 페이지, OpenAPI, US-03·US-04 E2E 완료.
- 잔존 센티넬: `pnpm sss:remaining` 결과 `TOTAL=0`.
- GitHub Actions Gate 실행 `32703707486`: Node 22 프로덕션 빌드, L1/L2/L3, E2E 20건 모두 PASS. 웹·워커 이미지는 GHCR 빌드/push 성공.
- 첫 실행 `32703249014`는 테스트가 CI의 `NEXT_PUBLIC_CDN_BASE_URL`을 격리하지 않아 실패했고, 구현 문제가 아닌 테스트 환경값을 `80893c9`에서 수정했다.
- 로컬 Windows는 Docker 런타임이 없어 Testcontainers 통합 스위트를 실행할 수 없고, Next standalone 파일 복사는 symlink `EPERM`이 난다. 동일 항목은 Linux CI에서 모두 통과했다.
- 운영 배포 workflow는 수동이며 이번 세션에는 실행하지 않았다. 배포가 필요하면 승인 후 `deploy.yml`에 SHA `80893c997fc154fae47f8ff957386b6475334941`, `deploy_worker=true`로 실행하고 외부 health를 확인한다. 비밀번호·토큰·S3 키는 문서나 채팅에 적지 않는다.
- T07의 자동화 구현은 끝났지만 실제 Chrome/Safari/Firefox/iOS Safari 수동 재생, Safari에서 hls.js 미로드, TTFF/CSP 콘솔 확인은 운영 전 수동 QA 항목으로 남아 있다.
- 다음 개발 세션은 `T08 SERIES_EPISODE / S1 Spec 확인`만 진행한다. 시작 전 `HARNESS.md`, `docs/INDEX.md`, `docs/10_TASKS/T08_SERIES_EPISODE.md`를 읽고 한 세션 한 단계 규칙을 지킨다.

---

## 1. 지금 어디까지 왔나

| 태스크 | 상태 |
|---|---|
| T00 부트스트랩 · T01 인프라 · T02 DB · T03 인증 · T04 스토리지 · T14 디자인시스템 | **완료** |
| T05 업로드 | S1·S2 완료, **S3 진행 중 — 잔존 마커 6** |
| T06~T13 | 미착수 |

숫자로 보면:

- API 엔드포인트 **9 / 50** (계약 기준)
- 화면 **4 / 16** (`/`, `/login`, `/signup`, `/verify`)
- Prisma 모델 **20 / 20** — 도메인 스키마는 전부 서 있다
- UI 프리미티브 **21 / 21** (08_UIUX §6 목록과 일치)
- 테스트 876 (단위) + 통합·E2E 는 CI

엔드포인트로는 18%지만 **되돌리기 어려운 결정은 대부분 끝났다.** 하네스(3층
게이트 · 계약 검사 9종), 전체 스키마, 인증·세션·권한, `withRoute`, 스토리지
계층이 서 있다. 남은 서버 작업은 기존 스키마 위에 서비스와 라우트를 얹는 일이다.

예외는 **T06 트랜스코드 워커** — `apps/worker` 디렉터리조차 없고 ffmpeg
파이프라인이라 성격이 다르다. 남은 것 중 가장 무겁다.

---

## 2. 바로 다음에 할 일

### T05/S3 잔존 마커 6개

```
pnpm sss:remaining        # T05: 6
```

| 마커 | 파일 | 내용 |
|---|---|---|
| `T05:useUpload` | `apps/web/src/hooks/use-upload.ts` | 상태기계 + 병렬 3 |
| `T05:uploadPart` | 같은 파일 | **XHR 로 PUT** (fetch 는 업로드 진행률을 못 준다) |
| `T05:resumeUpload` | 같은 파일 | localStorage 복원 + 서버 상태 대조 |
| `T05:pollTranscode` | 같은 파일 | 자산 상태 폴링 |

그다음 S3 목록의 나머지 (마커 없음, 새 파일):

- `apps/web/app/api/uploads/**` 라우트 5개
- `apps/web/src/components/upload/Uploader.tsx`, `UploadProgress.tsx`
- `apps/web/app/(studio)/studio/upload/page.tsx`
- `apps/web/e2e/upload-flow.e2e.ts` (US-02, US-09)

**라우트를 쓸 때 주의**: 업로드 생성 라우트의 레이트리밋은 티어 의존이다.
`RouteRateLimit.limit` 이 함수도 받도록 넓혀 두었다.

```ts
rateLimit: {
  bucket: 'uploads',
  limit: (capacity) => capacity.uploadHourlyCount,  // T0 = 5
  windowSec: 3600,
  by: 'user',
}
```

---

## 3. 사람이 결정해야 하는 것 (미결)

`_ISSUES.md` 에 전부 있다. 코드는 막히지 않지만 **스펙 문구가 실물과 어긋난
상태로 남아 있다.** 스펙은 불변이라 손대지 않았다.

| 번호 | 무엇 | 지금 코드는 |
|---|---|---|
| **ISS-006** | `07_AUTH_SECURITY` §1 이 `strategy: 'database'` 를 명시하지만 Auth.js 가 Credentials 와 함께 쓰면 **설정 자체를 거부**한다 | `'jwt'` + `jwt.encode` 브리지. 실질(DB 세션·즉시 취소)은 유지 |
| **ISS-009** | `05_API_CONTRACT` §10 은 업로드 20회/1시간·50GB/1일, `11_CAPACITY_TIERS` 는 T0 에서 5회·10GiB | capacity 를 따른다 (더 엄격한 쪽) |
| **ISS-010** | `00_PRODUCT.md` 는 **AIDREAM**, 도메인과 부트스트랩 페이지는 **iLOG** | AIDREAM. `messages/ko.ts` 의 `brand.name` 한 곳만 고치면 바뀐다 |

---

## 4. 배포 — 여기까지 되어 있다

`ISS-008` 참조. 세 칸 중 둘이 채워졌다.

| 칸 | 상태 |
|---|---|
| 이미지 빌드·push | **완료** — `gate.yml` 의 `image` 잡. `needs: gate` 로 "게이트 통과가 배포 조건" 을 구조로 만들었다. 태그는 커밋 SHA, `latest` 없음 |
| 배포 절차 | **완료** — `scripts/ops/deploy.sh` (pull → 마이그레이션 → 워커 → 웹 → 헬스 → 실패 시 자동 롤백) |
| 서버 적용 | **미완료** — 아래 |

### 서버에서 한 번만

```bash
curl -fsSLO https://raw.githubusercontent.com/yoo9857/dreamcine/main/scripts/ops/prepare-deploy.sh
bash prepare-deploy.sh
```

`deploy` 계정·공개키·docker 그룹·`BOOTSTRAP_MODE=false` 를 한 번에 처리하고,
GitHub Secrets 에 넣을 값을 출력한다. 멱등이라 두 번 실행해도 안전하다.

### GitHub Secrets

`DEPLOY_HOST` `DEPLOY_USER` `DEPLOY_PATH` `DEPLOY_SSH_KEY` `DEPLOY_KNOWN_HOSTS`
(선택 `DEPLOY_DOMAIN`). 그 뒤 Actions → **deploy** 워크플로를 SHA 와 함께
수동 실행한다.

자동 배포로 만들지 않은 이유: `O01_DEPLOY` §3-0 이 "정상이 아닌 상태에서
배포하지 않는다" 를 못박고 있고 그 판단은 사람이 한다.

### 배포 전 반드시 확인

- **부트스트랩을 끄면 `/` 가 앱으로 넘어간다.** Caddy 의 부트스트랩 분기가
  `/api/*` 를 뺀 전부를 가로채므로 앱과 공존할 수 없다.
- 그래서 임시 홈 `app/(main)/page.tsx` 를 만들어 두었다. **가짜 피드가 아니라
  정직한 비어있음 상태다.** T09 가 피드로 교체한다.
- 아직 없는 것: 상단바·사이드바·모바일 하단탭 (08_UIUX §2). **어느 태스크도
  소유하지 않는다.** T09 가 화면을 만들 때 같이 세우거나, 그 전에 별도로
  세워야 한다. 지금은 `(studio)` 레이아웃만 있다.

---

## 5. 이 프로젝트에서 반복해서 드러난 것

새로 들어오는 사람이 같은 함정에 빠지지 않도록 적는다. 전부 실제로 겪었다.

### 초록을 증명으로 읽지 않는다

게이트가 초록인데 로그인이 완전히 죽어 있던 적이 있다(ISS-006). 테스트가
스펙의 **문구**를 단정하고 있었기 때문이다 —
`expect(config.session.strategy).toBe('database')`. 확인해야 할 것은 문구가
아니라 "라이브러리가 이 설정을 받아들이는가" 였다.

### 스펙이 "린트로 막아라" 라고 하면 진짜로 막는다

`06_MEDIA_PIPELINE` §5 의 CDN 단일 지점 규칙을 린트로 걸자마자 **실제 위반이
나왔다** — `get-me.ts` 가 자기만의 `avatarUrl` 로 CDN URL 을 손으로 조립하고
있었다. 규칙을 켜기 전까지 아무도 몰랐다.

### 발동하지 않는 가드는 없는 것보다 나쁘다

depcruise 규칙을 만들고 통과해서 안심했는데, 되돌려도 통과했다(OBS-016).
코어 모듈이 `node:` 접두사 없이 그래프에 들어오고, 워크스페이스 패키지는
`doNotFollow: node_modules` 때문에 전이 추적이 아예 안 됐다. **가드를 만들면
반드시 되돌려서 실패하는지 확인한다.** 이 저장소의 모든 가드는 그렇게 확인했다.

### 검사가 있어도 실행되지 않으면 없는 것이다

`verify-infra.sh` 가 CORS `ExposeHeaders: ETag` 를 단정하고 있었지만 어느
워크플로도 그 스크립트를 부르지 않았다(OBS-017). 10_NFR §8 이 요구하는
커버리지 대상 중 절반이 vitest 설정에 없었다(OBS-014). 스펙이 요구하는데
게이트가 재지 않는 것을 발견하면 **연결하는 것이 먼저다.**

### 합의된 지연 상태를 게이트가 막으면 안 된다

Docker `COPY` 소스 전수 검사를 넣으려다 말았다 — `apps/worker` 가 아직 없어
즉시 실패하는데, 그것은 ISS-004 로 이미 합의된 상태다. 합의된 상태를 게이트가
막으면 사람이 게이트를 끄고 싶어진다. 그런 검사는 해당 코드가 생기는 태스크에서
함께 넣는다.

### 이스케이프

Bash heredoc 과 Python 힙 문서를 거치면 `\\` 가 `\` 로, `\\uXXXX` 가 실제
문자로 바뀐다. 정규식·백슬래시가 든 파일은 **Write 도구로 직접 쓰거나**
`chr(92)` 로 조립한다. 이것 때문에 여러 번 깨졌다.

---

## 6. 실행 요약

```bash
pnpm gate:s2          # L1 정적 (lint · tsc -b · depcruise · e2e:collect · prettier)
pnpm gate:contract    # L2 계약 (openapi·prisma·errors·limits·deps·capacity·proxy·tokens)
pnpm gate             # 3층 전부 (L3 은 Docker 필요)
pnpm sss:remaining    # 잔존 NotImplementedError 마커
```

로컬(Windows)에서 안 되는 것:

- **Docker 없음** → 통합·E2E 는 CI 가 유일한 검증자다 (ISS-005)
- **standalone 빌드** → 심볼릭 링크 권한(EPERM)으로 실패. 컴파일까지는 된다
- 그래서 `pnpm vitest run --exclude '**/*.integration.test.ts'` 로 돌리면
  db·services 커버리지 임계값이 로컬에서만 실패한다. **정상이다**

CI 는 `.github/workflows/gate.yml` 하나에 gate → image 순으로 들어 있다.
실패 원인은 **annotation 에 실려 있다** — 워크플로 로그 다운로드는 관리자
권한이 필요하므로 그렇게 만들어 두었다.

---

## 2026-08-23 운영 확인

- GitHub `origin/main` 최신 커밋: `e5f74d8` (`T05/S3: 인수인계 문서`)
- 서버 `/opt/dreamcine` 커밋: `46fbef7` — 최신 커밋 미배포
- 서버 운영 `.env`: 미존재 (`.env.example`만 존재)
- `CDN_BASE_URL`: 운영값 미설정
- 실행 컨테이너: `aidream-caddy-1`만 실행 중
- 결론: Git push는 완료됐으나 운영 배포는 환경변수 준비 후 진행 필요
