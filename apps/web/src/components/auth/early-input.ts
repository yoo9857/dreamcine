import { useEffect, useState, useSyncExternalStore } from 'react'

const subscribe = (): (() => void) => () => undefined

/**
 * 화면이 입력을 받을 준비가 됐는가. 서버가 그린 HTML 에서는 `false` 다.
 *
 * 준비되기 전에 제출하면 우리 처리기가 아직 없어서 브라우저가 폼을 직접 보낸다.
 * 그러면 비밀번호가 `?password=…` 로 주소와 서버 기록에 남는다. 제출 단추를
 * 이 값이 참일 때만 켜면 클릭도 Enter 도 브라우저가 보내지 않는다.
 */
export function useFormReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}

/**
 * 준비되기 전에 적은 글자를 되돌려 놓는다.
 *
 * react-hook-form 은 입력 칸에 붙는 순간 기본값으로 덮어쓴다. 느린 휴대폰에서는
 * 이미 적은 이메일이 눈앞에서 지워진다. 렌더 중에 읽어야 덮어쓰기 전이다.
 */
export function useEarlyInput(
  formId: string,
  restore: (name: string, value: string | boolean) => void,
): void {
  const [early] = useState<readonly (readonly [string, string | boolean])[]>(
    () => {
      if (typeof document === 'undefined') return []
      const form = document.getElementById(formId)
      if (!(form instanceof HTMLFormElement)) return []
      return [...form.querySelectorAll('input')]
        .filter(({ name }) => name !== '')
        .map(
          ({ name, type, checked, value }) =>
            [name, type === 'checkbox' ? checked : value] as const,
        )
        .filter(([, value]) => value !== '' && value !== false)
    },
  )

  useEffect(() => {
    for (const [name, value] of early) restore(name, value)
    // 처음 한 번만 되돌린다. 그 뒤의 입력은 폼이 직접 받는다.
  }, [])
}
