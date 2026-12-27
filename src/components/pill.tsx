import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

const TONES = {
  green: 'bg-[#14291c] text-[#86efac]',
  amber: 'bg-[#2e2410] text-[#fcd34d]',
  red: 'bg-[#331616] text-[#fca5a5]',
  grey: 'bg-[#27272a] text-[#d4d4d8]',
  outline: 'border text-[#d4d4d8]',
} as const

export type Tone = keyof typeof TONES

/** A small coloured state label. */
export function Pill({ tone = 'grey', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>
      {children}
    </span>
  )
}
