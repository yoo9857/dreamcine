# Resend DNS 설정 — dreamfixo.com

2027년 1월 1일에 등록하고 인증을 마쳤습니다. 이전 도메인은 Resend 에서 지웠습니다.

## Resend 도메인 설정

```text
Domain: dreamfixo.com
Region: Tokyo (ap-northeast-1)
Custom Return-Path: send
Click Tracking: Disabled
Open Tracking: Disabled
Receiving: Disabled
```

## 1. DKIM

Linode의 `Domains` → `dreamfixo.com` → `TXT Record`에서 추가합니다. 값이 길어 입력하다
글자가 빠지기 쉬우므로, 저장한 뒤 실제 DNS 값과 글자 단위로 비교합니다.

```text
Hostname: resend._domainkey
Value: p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC12baSGe336NyHTYBUUqKXP5/T6oV2WmBTrQvikME1dBPhWmODhSivHWd4o/WZG+yLB7FQX0jKMK3WYuW1ess+M0bUuhaEuyoAKGAifZ1sNO9zZo+jCekzaR4gK6PsHCR1CnbIo6OdMC3Iab5vFS2AT43B+pR6WZE6htpyUwcbbQIDAQAB
TTL: Default
```

## 2. 발송 경로

Linode의 `CNAME Record`에서 두 개를 추가합니다. 같은 이름(`send`)의 MX 나 TXT 가 있으면
CNAME 과 함께 둘 수 없으므로 먼저 지웁니다.

```text
Hostname: rsend
Alias to: rsend-apne1.forge.rmta.net

Hostname: send
Alias to: send.forge.rmta.net
```

## 3. DMARC

Linode의 `TXT Record`에서 추가합니다.

```text
Hostname: _dmarc
Value: v=DMARC1; p=none;
TTL: Default
```

## 주의사항

- 기존 `mx.zoho.com`, `mx2.zoho.com`, `mx3.zoho.com` MX 레코드는 삭제하지 않습니다.
- Resend의 `Enable Receiving`은 활성화하지 않습니다.
- DNS 레코드를 모두 추가한 후 Resend에서 `Verify DNS Records` 또는 `Enable Sending`을 실행합니다.
- DNS 인증이 완료되면 Resend 상태가 `Verified`로 표시됩니다.

## 애플리케이션 환경변수

Resend에서 `Sending access` 권한의 API 키를 생성한 뒤 `apps/web/.env.local`에 설정합니다.

```env
APP_URL=http://localhost:3000
SMTP_URL=smtps://resend:RESEND_API_KEY@smtp.resend.com:465
MAIL_FROM=noreply@dreamfixo.com
```

운영 서버에서는 실제 서비스 주소를 사용합니다.

```env
APP_URL=https://dreamfixo.com
```

API 키는 문서나 Git에 저장하지 않습니다.
