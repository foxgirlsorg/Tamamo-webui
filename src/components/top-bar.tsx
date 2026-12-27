import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { TopBarContext } from '@/lib/top-bar'

/** Renders its children into the top bar: controls on the left, a note on the right. */
export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const slots = useContext(TopBarContext)
  return (
    <>
      {left && slots.left ? createPortal(left, slots.left) : null}
      {right && slots.right ? createPortal(<span>{right}</span>, slots.right) : null}
    </>
  )
}
