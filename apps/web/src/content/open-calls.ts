/**
 * 지금 작품을 낼 수 있는 AI 영상 공모전과 영화제.
 *
 * 아직 관리 화면이 없어 여기서 직접 더한다. 더할 때 지킬 것:
 *  - 날짜와 조건은 주최 측 공식 페이지에서 본 것만 적는다. 모음 사이트는 자주 틀린다.
 *  - 한국에서 낼 수 없는 곳은 넣지 않는다. 칸 WAIFF 본선도 서울 예선을 거쳐야 한다.
 *  - 접수 전이거나 마감된 것은 저절로 빠지므로 미리 넣어 두거나 남겨 둬도 된다.
 */
export interface OpenCall {
  readonly id: string
  readonly kind: '공모전' | '영화제'
  readonly title: string
  readonly organizer: string
  /** 접수 첫날과 마감일. 공식 페이지에 적힌 현지 날짜, YYYY-MM-DD. */
  readonly opensOn: string
  readonly closesOn: string
  /** 목록에서 한눈에 볼 조건 하나. */
  readonly highlight: string
  readonly detail: string
  readonly href: string
}

/** 2026-12-31 에 공식 페이지에서 확인했다. */
export const OPEN_CALLS: readonly OpenCall[] = [
  {
    id: 'bisff-ai-2027',
    kind: '영화제',
    title: '부산국제단편영화제 AI 경쟁',
    organizer: '부산국제단편영화제',
    opensOn: '2026-11-09',
    closesOn: '2027-01-11',
    highlight: '2편에 상금 300만 원씩',
    detail:
      '30분 미만 작품을 받습니다. 참가비는 23,000원이고, 온라인에 전편을 공개한 작품은 낼 수 없습니다.',
    href: 'https://bisff.org/page/?pid=recruitment01',
  },
  {
    id: 'daesung-ai-ad-1',
    kind: '공모전',
    title: '대성 AI 영상 광고 공모전',
    organizer: '대성쎌틱에너시스·대성히트에너시스',
    opensOn: '2026-12-21',
    closesOn: '2027-01-17',
    highlight: '총상금 2,000만 원',
    detail:
      '30초 이상 영상 광고나 1분 이내 숏폼을 받습니다. 만 14세 이상이면 참여할 수 있습니다.',
    href: 'https://aimk.ai/contest/4',
  },
  {
    id: 'storyleague-2026-27',
    kind: '공모전',
    title: '스토리리그 AI 영상 공모전',
    organizer: 'TNJ INTERNATIONAL',
    opensOn: '2026-11-30',
    closesOn: '2027-01-30',
    highlight: '총상금 400만 원',
    detail:
      '2분 이내 영상을 받습니다. 만 14세 이상이면 국적에 상관없이 참여할 수 있습니다.',
    href: 'https://storyleague.co.kr/',
  },
  {
    id: 'hkust-aiff-2027',
    kind: '영화제',
    title: 'HKUST AI 영화제',
    organizer: '홍콩과학기술대학교',
    opensOn: '2026-11-02',
    closesOn: '2027-02-28',
    highlight: '참가비 없음',
    detail:
      '본선 경쟁은 3분, 학생 부문은 1분을 넘는 작품을 받습니다. 2027년 5월 홍콩에서 열릴 예정입니다.',
    href: 'https://aiff.hkust.edu.hk/',
  },
  {
    id: 'sapporo-ai-2027',
    kind: '영화제',
    title: '삿포로 국제 AI 영화제',
    organizer: '삿포로 국제 AI 영화제 실행위원회',
    opensOn: '2026-12-19',
    closesOn: '2027-02-28',
    highlight: '참가비 10달러',
    detail:
      '3~15분 작품을 받습니다. 영어와 일본어 자막을 영상에 넣어야 하고, 상금은 없습니다.',
    href: 'https://www.sapporo-ai.com/en/submit.html',
  },
  {
    id: 'waiff-seoul-2027',
    kind: '영화제',
    title: '세계AI영화제 서울',
    organizer: '비전컬쳐',
    opensOn: '2027-01-01',
    closesOn: '2027-03-01',
    highlight: '11개 부문',
    detail:
      '단편, 장편, 광고, 뮤직비디오 등을 받습니다. 한국 국적이거나 한국에 장기 체류하면 낼 수 있습니다.',
    href: 'https://www.worldaifilmfestival.kr/',
  },
  {
    id: 'eucnff-ai-2027',
    kind: '영화제',
    title: 'EU–중국 영화제 AI 부문',
    organizer: 'EU–China Film Festival',
    opensOn: '2026-12-08',
    closesOn: '2027-03-15',
    highlight: '18편에 1,000유로씩',
    detail:
      '2024년 이후에 완성한 단편, 장편, 마이크로드라마를 받습니다. 참가비는 없습니다.',
    href: 'https://www.eucnff.com/ai-cinema/call-for-entries-en/',
  },
  {
    id: 'runway-aif-2027',
    kind: '영화제',
    title: 'Runway AI 페스티벌',
    organizer: 'Runway',
    opensOn: '2026-11-18',
    closesOn: '2027-04-05',
    highlight: '대상 5만 달러',
    detail:
      'AI로 만든 3~10분 영상을 받습니다. 참가비는 없고, 만 18세 이상이면 낼 수 있습니다.',
    href: 'https://aif.runway.com/',
  },
  {
    id: 'ai-for-good-2027',
    kind: '영화제',
    title: 'AI for Good 영화제',
    organizer: '국제전기통신연합(ITU)',
    opensOn: '2027-01-15',
    closesOn: '2027-05-01',
    highlight: '제네바에서 상영',
    detail:
      '1~10분 작품을 받습니다. 2026년 9월 이후에 완성한 작품이어야 합니다.',
    href: 'https://aiforgood.itu.int/ai-for-good-film-festival/',
  },
]
