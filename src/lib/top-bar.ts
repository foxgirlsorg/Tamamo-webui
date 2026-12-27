import { createContext } from 'react'

/** Where screens put their controls in the app's top bar. */
export const TopBarContext = createContext<{ left: HTMLElement | null; right: HTMLElement | null }>({
  left: null,
  right: null,
})
