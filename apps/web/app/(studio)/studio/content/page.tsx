import { redirect } from 'next/navigation'

/** 작품 목록은 스튜디오 첫 화면이다. 알림과 북마크에 남은 주소를 잇는다. */
export default function StudioContentPage(): never {
  redirect('/studio')
}
