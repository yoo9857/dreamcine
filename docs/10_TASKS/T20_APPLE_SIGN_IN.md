# T20 — iOS 앱의 Apple 로그인

## 목표

앱에서 "Apple로 계속하기" 를 누르면 비밀번호 없이 로그인하고, 처음이면 약관 동의와
생년월일을 받은 뒤 가입한다. (ISS-025)

## 흐름

1. 앱이 무작위 `nonce` 를 만들고 Apple 에는 SHA-256 만 보낸다.
2. Apple 이 준 신원 토큰과 `nonce` 원문을 `POST /api/auth/apple` 에 보낸다.
3. 서버가 서명, 발급자, 대상 앱, 시간, nonce 를 검증한다.
4. 연결된 계정이 있으면 세션 쿠키를 준다. 처음이면 `PROFILE_REQUIRED` 로 답하고, 앱이 가입
   정보를 담아 같은 토큰으로 다시 보낸다. 토큰은 발급 뒤 15분까지만 받는다.

## 계정 연결 규칙

| 상황 | 처리 |
|---|---|
| 이미 연결된 Apple 신원 | 로그인 |
| 같은 이메일의 **인증된** 계정이 있음 | 연결하고 로그인 |
| 같은 이메일의 **미인증** 계정이 있음 | `E_USER_EMAIL_TAKEN`. 남이 미리 만든 계정일 수 있어 연결하지 않는다 |
| 처음 | 약관·개인정보 동의와 생년월일을 받고 가입. 이메일은 인증된 것으로 본다 |

## 파일

| 경로 | 책임 |
|---|---|
| `apps/web/src/auth/identity-token.ts` | 신원 토큰 검증. 공급자에 매이지 않아 Google 도 같은 함수를 쓸 수 있다 |
| `apps/web/src/auth/apple.ts` | Apple 의 주소, 코드 교환, 연결 끊기 |
| `apps/web/src/services/auth/sign-in-with-social.ts` | 로그인·연결·가입 판단. Google(T22)과 함께 쓴다 |
| `apps/web/app/api/auth/apple/route.ts` | HTTP |
| `apps/web/app/api/auth/social/route.ts` | 켜 둔 공급자 목록. 앱이 이것을 보고 버튼을 그린다 |

## 운영에서 켜는 방법

1. Apple Developer 에서 App ID `kr.signpost.ilog` 에 Sign in with Apple 을 켠다.
2. Keys 에서 Sign in with Apple 키를 만들어 `.p8` 을 받는다.
3. `APPLE_SIGN_IN_CLIENT_ID=kr.signpost.ilog`, `APPLE_TEAM_ID`, `APPLE_SIGN_IN_KEY_ID`,
   `APPLE_SIGN_IN_PRIVATE_KEY` 를 등록하고 웹을 배포한다.
4. "이메일 가리기" 를 고른 회원에게 메일을 보내려면 Apple 의 Private Email Relay 에
   발신 도메인을 등록한다.

키 세 값이 없으면 로그인은 되지만 탈퇴할 때 Apple 연결을 끊지 못한다. App Store 심사 지침
5.1.1(v) 이 요구하므로 출시 전에 반드시 넣는다.

## 완료 조건

- [x] 위조, 만료, 다른 앱용, nonce 불일치 토큰을 거절한다
- [x] 미인증 계정에 연결하지 않는다
- [x] 탈퇴할 때 연결을 끊고, 실패해도 탈퇴는 진행된다
- [ ] 운영에서 실제 Apple 계정으로 가입, 로그인, 탈퇴를 확인한다
