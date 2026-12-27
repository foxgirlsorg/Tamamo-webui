import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

/** A row of choices where one is picked. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  className,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
  disabled?: boolean
  className?: string
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      // Clicking the picked one again would clear it: keep it.
      onValueChange={(v) => v && onChange(v as T)}
      disabled={disabled}
      aria-label={label}
      spacing={1}
      className={cn('rounded-lg bg-muted p-1', className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          className="h-7 rounded-md px-3 text-[13px] data-[state=on]:bg-background data-[state=on]:text-foreground"
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
