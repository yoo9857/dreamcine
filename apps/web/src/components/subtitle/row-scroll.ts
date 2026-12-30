/** 줄을 목록의 가운데로 옮긴다. */
export function bringIntoView(list: HTMLElement | null, id: string): void {
  if (list === null) return
  const row = [...list.querySelectorAll<HTMLElement>('[data-cue]')].find(
    (candidate) => candidate.dataset.cue === id,
  )
  if (row === undefined) return
  const box = row.getBoundingClientRect()
  const view = list.getBoundingClientRect()
  // 목록보다 큰 줄은 가운데 두면 글자가 위로 잘린다. 글자부터 보인다.
  const above = Math.max(0, (view.height - box.height) / 2)
  const distance = box.top - view.top - above
  // 먼 곳까지 미끄러지면 지나가는 묶음이 그려지며 높이가 바뀌어 자리를 놓친다.
  const behavior =
    Math.abs(distance) > view.height * 2 ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth'
  list.scrollBy({ top: distance, behavior })
}
