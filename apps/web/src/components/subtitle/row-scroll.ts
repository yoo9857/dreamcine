/**
 * 줄을 보이는 자리의 가운데로 옮긴다. 넓은 화면은 목록 안에서, 좁은 화면은
 * 페이지에서 넘긴다. 페이지에서 넘길 때는 위에 붙은 영상과 아래 막대에 가리지
 * 않게 CSS 의 `scroll-margin` 이 자리를 비워 둔다.
 */
export function bringIntoView(list: HTMLElement | null, id: string): void {
  if (list === null) return
  const row = [...list.querySelectorAll<HTMLElement>('[data-cue]')].find(
    (candidate) => candidate.dataset.cue === id,
  )
  if (row === undefined) return
  const inside = getComputedStyle(list).overflowY === 'auto'
  const box = row.getBoundingClientRect()
  const view = inside
    ? list.getBoundingClientRect()
    : { top: 0, height: window.innerHeight }
  // 목록보다 큰 줄은 가운데 두면 글자가 위로 잘린다. 글자부터 보인다.
  const above = Math.max(0, (view.height - box.height) / 2)
  const distance = box.top - view.top - above
  // 먼 곳까지 미끄러지면 지나가는 묶음이 그려지며 높이가 바뀌어 자리를 놓친다.
  const behavior =
    Math.abs(distance) > view.height * 2 ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth'
  if (!inside) {
    row.scrollIntoView({ block: 'center', behavior })
    return
  }
  list.scrollBy({ top: distance, behavior })
  // 가로로 누운 휴대폰에서는 목록 자체가 화면 아래에 걸쳐 있을 수 있다.
  list.parentElement?.scrollIntoView({ block: 'nearest', behavior })
}
