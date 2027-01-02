import Link from 'next/link'
import type { ReactNode } from 'react'

import { PolicyBar } from '@/src/components/layout/PolicyBar'
import { CONTACT_EMAIL, PRIVACY_MAILTO } from '@/src/content/contact'
import { PRIVACY_VERSION } from '@/src/lib/policies'
import { publicPageMetadata } from '@/src/lib/seo/site'

export const metadata = publicPageMetadata({
  title: '개인정보 처리방침',
  description:
    '드림픽소 개인정보 처리방침. 수집 항목, 이용 목적, 보관과 이용자 권리를 설명합니다.',
  path: '/privacy',
})

export default function PrivacyPage(): ReactNode {
  return (
    <>
      <PolicyBar />
      <main className="policy-page">
        <header>
          <span>DREAMFIXO PRIVACY</span>
          <h1>개인정보 처리방침</h1>
          <p>시행일 및 문서 버전: {PRIVACY_VERSION}</p>
        </header>
        <article>
          <section>
            <h2>1. 수집 항목과 목적</h2>
            <div className="policy-body">
              <div>
                <h3>계정</h3>
                <p>
                  계정 생성과 인증을 위해 이메일, 사용자명, 비밀번호 해시를
                  처리합니다. 연령에 맞는 시청 환경과 서비스 분석을 위해
                  생년월일, 성별, 이용 목적, 국가를 처리하며 선택 동의한
                  경우에만 마케팅 이메일을 보냅니다.
                </p>
                <p>
                  Google 계정으로 가입하거나 로그인하면 Google이 확인한 이메일과
                  계정 식별값을 받아 본인 확인에만 사용합니다. Google 비밀번호는
                  받지 않습니다.
                </p>
              </div>
              <div>
                <h3>회원 간 메시지</h3>
                <p>
                  회원 간 메시지 기능을 이용하면 대화를 전달하고 보여 주기 위해
                  메시지 본문, 보낸 사람과 받는 사람, 보낸 시각, 읽음 여부를
                  처리합니다. 메시지는 대화 당사자에게만 표시됩니다.
                </p>
              </div>
              <div>
                <h3>크리에이터 지원서</h3>
                <p>
                  크리에이터 지원서를 내면 지원 검토와 연락을 위해 이름 또는
                  활동명, 이메일, 작품 링크, 추구하는 창작 방향을 처리하고, 유입
                  경로 통계를 위해 알게 된 경로를 처리합니다. 추가 작품 링크와
                  경험·사용 도구는 적은 경우에만 처리합니다. 제출·동의 시각과
                  검토 상태를 함께 기록하며, 지원서는 관리자만 볼 수 있습니다.
                  반복 제출을 막기 위해 접속 IP를 최대 24시간 보관합니다.
                </p>
              </div>
              <div>
                <h3>지원서 설문</h3>
                <p>
                  지원서의 설문은 선택입니다. 답한 문항에 한해 참여 의향, 알맞은
                  시즌 가격, 선공개 조건과 기간, 창작자 수익 몫에 대한 답변을
                  지원 정보와 함께 저장하고, 서비스 설계와 통계에만 사용합니다.
                  답변은 지원 결과에 영향을 주지 않습니다. 설문 결과를 외부에
                  알릴 때는 누구의 답인지 알 수 없는 통계로만 씁니다.
                </p>
              </div>
            </div>
          </section>
          <section>
            <h2>2. 보유와 파기</h2>
            <div className="policy-body">
              <div>
                <h3>계정</h3>
                <p>
                  계정 이용 중 필요한 정보는 서비스 제공 기간 동안 보관합니다.
                  탈퇴나 동의 철회 후에는 법령상 보존 의무가 있는 정보를 분리
                  보관하고, 그 밖의 정보는 복구할 수 없는 방식으로 파기합니다.
                  보안 로그의 IP는 원문 대신 해시로 저장합니다.
                </p>
              </div>
              <div>
                <h3>회원 간 메시지</h3>
                <p>
                  회원 간 메시지는 대화 당사자 중 한 사람의 계정이 파기될 때 그
                  대화 전체와 함께 파기됩니다.
                </p>
              </div>
              <div>
                <h3>크리에이터 지원서와 설문</h3>
                <p>
                  크리에이터 지원 정보와 설문 답변은 마지막으로 제출한 날부터
                  1년 동안 보관한 뒤 파기합니다. 그 전이라도 삭제를 요청하거나,
                  지원서와 같은 이메일로 가입한 계정이 파기되면 함께 파기합니다.
                </p>
              </div>
            </div>
          </section>
          <section>
            <h2>3. 제공·처리위탁·국외 이전</h2>
            <div className="policy-body">
              <p>
                법적 근거가 없으면 개인정보를 제3자에게 판매하거나 제공하지
                않습니다. 메일 전송, 인프라, 저장소 등 서비스 제공업체를
                이용하는 경우 필요한 범위로 제한하고 계약과 보안조치를
                적용합니다. 구체적인 업체·국가·이전 항목은 정식 출시 전에 이
                문서에 확정 고지합니다.
              </p>
            </div>
          </section>
          <section>
            <h2>4. 이용자의 권리</h2>
            <div className="policy-body">
              <p>
                계정 관리 화면에서 동의 현황을 확인하고 마케팅 동의를 즉시
                철회할 수 있습니다. 개인정보 열람·정정·삭제·처리정지 또는 계정
                탈퇴 요청은 <a href={PRIVACY_MAILTO}>{CONTACT_EMAIL}</a>으로
                접수할 수 있습니다.
              </p>
              <p>
                로그인 없이 낸 크리에이터 지원 정보와 설문 답변도 같은 주소로
                요청할 수 있습니다. 본인 확인을 위해 지원할 때 쓴 이메일로 보내
                주세요. 설문 답변만 삭제할 수도 있습니다.
              </p>
            </div>
          </section>
          <section>
            <h2>5. 보호조치와 문의</h2>
            <div className="policy-body">
              <p>
                전송구간 암호화, 비밀번호 단방향 해시, 최소 권한, 감사 로그를
                적용합니다. 개인정보 보호 문의는 {CONTACT_EMAIL}으로 보내
                주세요.
              </p>
            </div>
          </section>
          <aside>
            이 문서는 서비스 기능 연결을 위한 운영 초안입니다. 정식 출시 전
            국내외 적용 법률, 수탁사, 보유기간 및 개인정보 보호책임자 정보를
            법률 검토 후 확정해야 합니다.
          </aside>
        </article>
        <footer>
          <Link href="/terms">이용약관</Link>
          <Link href="/">홈으로</Link>
        </footer>
      </main>
    </>
  )
}
