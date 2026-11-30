import { ArrowLeftIcon, CheckIcon, PlusIcon, Trash2Icon, TrendingUpIcon, TrophyIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatDecimal } from '@/lib/format'
import type { Gym } from '@/lib/plates'
import { cn } from '@/lib/utils'
import { WEIGHT_STEP_KG, type DraftSet } from './draft'
import type { LastTimeComparison } from './last-time'
import { RIR_OPTIONS, matchesRirOption } from '@/lib/rir'
import { PlateLine } from './PlateLine'
import { Stepper } from './Stepper'

interface ActiveSetProps {
  number: number
  set: DraftSet
  canGoBack: boolean
  /** The reps and weight entered would beat the exercise's best estimated 1RM. */
  isRecord: boolean
  /** The user's bar and plates on a barbell lift, for what to load on each side; null otherwise. */
  gym: Gym | null
  /** The same set last session; null for a warm-up or an exercise without history. */
  lastTime: LastTimeComparison | null
  onAdjust: (field: 'reps' | 'weightKg', delta: number) => void
  onChange: (changes: Partial<Pick<DraftSet, 'reps' | 'weightKg' | 'rpe'>>) => void
  onDone: () => void
  onBack: () => void
  onRemove: () => void
}

/**
 * The only set with controls: you fill it in, press "Hecho" and the next one opens. Everything
 * already logged sits above as a summary line, so the gym floor screen holds one decision at a time.
 */
export function ActiveSet({
  number,
  set,
  canGoBack,
  isRecord,
  gym,
  lastTime,
  onAdjust,
  onChange,
  onDone,
  onBack,
  onRemove,
}: ActiveSetProps) {
  const rpeLabelId = useId()
  // A warm-up goes by its name: the working sets are the ones numbered.
  const name = set.isWarmup ? 'calentamiento' : `serie ${number}`
  // Opened already when the set carries an effort, e.g. coming back to correct it.
  const [rpeOpen, setRpeOpen] = useState(set.rpe !== null)

  return (
    <div className="border-primary/50 bg-primary/5 space-y-3 rounded-lg border p-2">
      <div className="flex items-center justify-between">
        <span className={cn('eyebrow', set.isWarmup ? 'text-muted-foreground' : 'text-foreground')}>
          {set.isWarmup ? 'Calentamiento' : `Serie ${number}`}
        </span>
        <Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${name}`} onClick={onRemove}>
          <Trash2Icon />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stepper
          label="Peso (kg)"
          value={set.weightKg}
          step={WEIGHT_STEP_KG}
          inputMode="decimal"
          onAdjust={(delta) => onAdjust('weightKg', delta)}
          onChange={(weightKg) => onChange({ weightKg })}
        />
        <Stepper
          label="Reps"
          value={set.reps}
          step={1}
          inputMode="numeric"
          onAdjust={(delta) => onAdjust('reps', delta)}
          onChange={(reps) => onChange({ reps })}
        />
      </div>

      {gym !== null && <PlateLine weightKg={set.weightKg} gym={gym} />}

      {lastTime && <LastTimeLine comparison={lastTime} onBeat={(target) => onChange(target)} />}

      {isRecord && (
        <p
          role="status"
          className="bg-chart-4/15 text-chart-4 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium"
        >
          <TrophyIcon className="motion-safe:animate-in motion-safe:spin-in-12 size-4 shrink-0" aria-hidden />
          Con {set.reps} reps a {formatDecimal(set.weightKg)} kg haces récord personal
        </p>
      )}

      {/* Optional and mostly skipped, so it stays folded and leaves "Hecho" within reach. */}
      {!rpeOpen ? (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground -ml-1 h-8"
          aria-expanded={false}
          aria-label="Reps en reserva: anota cuántas te quedaban"
          onClick={() => setRpeOpen(true)}
        >
          <PlusIcon />
          Reps en reserva
        </Button>
      ) : (
        <div>
          <p id={rpeLabelId} className="text-muted-foreground mb-1 text-xs">
            ¿Cuántas reps más podías hacer? (opcional)
          </p>
          {/* Toggle buttons rather than a select: one tap, and tapping the chosen one clears it. */}
          <div role="group" aria-labelledby={rpeLabelId} className="grid grid-cols-5 gap-1">
            {RIR_OPTIONS.map((option) => {
              const selected = matchesRirOption(set.rpe, option)
              return (
                <Button
                  key={option.label}
                  variant={selected ? 'default' : 'outline'}
                  className="h-9 px-0 text-sm tabular-nums"
                  aria-pressed={selected}
                  aria-label={`Me quedaban ${option.label} reps`}
                  onClick={() => onChange({ rpe: selected ? null : option.rpe })}
                >
                  {option.label}
                </Button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {canGoBack && (
          <Button
            variant="outline"
            size="icon-lg"
            className="size-12 shrink-0"
            aria-label="Corregir la serie anterior"
            onClick={onBack}
          >
            <ArrowLeftIcon />
          </Button>
        )}
        <Button size="lg" className="h-12 flex-1 text-base" aria-label={`Hecho, ${name}`} onClick={onDone}>
          <CheckIcon />
          Hecho
        </Button>
      </div>
    </div>
  )
}

/**
 * Progressive overload made visible: the same set last session, live against what is entered now, and
 * one tap to aim for one more rep when it is not beaten yet.
 */
function LastTimeLine({
  comparison: { last, verdict },
  onBeat,
}: {
  comparison: LastTimeComparison
  onBeat: (target: Pick<DraftSet, 'reps' | 'weightKg'>) => void
}) {
  const ahead = verdict === 'beaten' || verdict === 'extra'
  const lastText = last && (
    <span className="whitespace-nowrap">
      {formatDecimal(last.weight_kg)} kg × {last.reps}
    </span>
  )

  return (
    <div
      role="status"
      className={cn(
        'flex min-h-9 items-center gap-2 rounded-md px-2 py-1 text-sm',
        ahead ? 'bg-primary/15 text-foreground font-medium' : 'bg-muted text-muted-foreground',
      )}
    >
      <TrendingUpIcon className={cn('size-4 shrink-0', ahead && 'text-primary')} aria-hidden />
      <span className="flex-1">
        {verdict === 'beaten' && <>Superas la última vez ({lastText})</>}
        {verdict === 'extra' && 'Una serie más que la última vez'}
        {verdict === 'matched' && <>Igual que la última vez ({lastText})</>}
        {verdict === 'below' && <>Última vez: {lastText}</>}
      </span>
      {last && !ahead && (
        <Button
          variant="outline"
          size="sm"
          className="h-7 shrink-0"
          aria-label={`Supéralo: ${last.reps + 1} reps a ${formatDecimal(last.weight_kg)} kg`}
          onClick={() => onBeat({ weightKg: last.weight_kg, reps: last.reps + 1 })}
        >
          Supéralo: {last.reps + 1} reps
        </Button>
      )}
    </div>
  )
}
