import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatSeconds } from '@/lib/format'
import { REST_OPTIONS } from './rest-choice'

interface RestTimeSheetProps {
  open: boolean
  /** The time already counting down, marked among the options. */
  selected: number
  onSelect: (seconds: number) => void
  /** Closed without choosing: the marked time stays. */
  onClose: () => void
}

/**
 * How long to rest, asked once per workout. The countdown is already running behind it, so nobody
 * loses rest by thinking about it, and one tap answers.
 */
export function RestTimeSheet({ open, selected, onSelect, onClose }: RestTimeSheetProps) {
  const marked = useRef<HTMLButtonElement>(null)
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        initialFocus={marked}
        className="mx-auto max-w-2xl gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="pr-12 pb-0">
          <SheetTitle>¿Cuánto quieres descansar?</SheetTitle>
          <SheetDescription>Para todo el entreno. Ya está contando.</SheetDescription>
        </SheetHeader>
        <div className="grid grid-cols-3 gap-2 p-4">
          {REST_OPTIONS.map((seconds) => (
            <Button
              key={seconds}
              ref={seconds === selected ? marked : undefined}
              variant={seconds === selected ? 'default' : 'secondary'}
              className="h-14 text-lg tabular-nums"
              aria-pressed={seconds === selected}
              aria-label={`${formatSeconds(seconds)} minutos`}
              onClick={() => onSelect(seconds)}
            >
              {formatSeconds(seconds)}
            </Button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
