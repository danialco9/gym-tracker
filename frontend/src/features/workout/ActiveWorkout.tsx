import { useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { useRef, useState, type Dispatch } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCurrentUser } from '@/features/auth/queries'
import { ApiError } from '@/lib/api'
import { formatDecimal, formatTime, plural } from '@/lib/format'
import { needsIosInstall } from '@/lib/install'
import { gymOf } from '@/lib/plates'
import { randomId } from '@/lib/id'
import type { Exercise } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useGoalPlans } from '@/features/goal/queries'
import { useProgressOverview } from '@/features/progress/queries'
import { useCelebrateMilestones } from '@/features/progress/useCelebrateMilestones'
import {
  completedSetCount,
  continuesRound,
  draftReducer,
  nextPendingSet,
  toWorkoutPayload,
  workingSetNumber,
  type DraftAction,
  type WorkoutDraft,
} from './draft'
import { ExerciseCard } from './ExerciseCard'
import { ExerciseCarousel, type ExerciseCarouselHandle } from './ExerciseCarousel'
import { ExercisePicker } from './ExercisePicker'
import { enqueueWorkout, isTransient } from './outbox'
import { lastSessionQuery, useExercises, useSaveWorkout } from './queries'
import { useRestNotification, useRestPushSetting } from './rest-push'
import { loadLastRest, saveLastRest } from './rest-choice'
import { RestBar } from './RestBar'
import { RestTimeSheet } from './RestTimeSheet'
import { SwapExerciseSheet } from './SwapExerciseSheet'
import { DEFAULT_REST_SECONDS, WARMUP_REST_SECONDS, useRestTimer } from './useRestTimer'

interface ActiveWorkoutProps {
  draft: WorkoutDraft
  dispatch: Dispatch<DraftAction>
}

export function ActiveWorkout({ draft, dispatch }: ActiveWorkoutProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  // The exercise being swapped (by entry id), first among its alternatives and then, if none will do,
  // in the whole catalog.
  const [swapping, setSwapping] = useState<{ entryId: string; searching: boolean } | null>(null)
  const queryClient = useQueryClient()
  const carousel = useRef<ExerciseCarouselHandle>(null)
  const timer = useRestTimer()
  const saveWorkout = useSaveWorkout()
  const celebrateMilestones = useCelebrateMilestones()
  const navigate = useNavigate()
  const currentUser = useCurrentUser().data
  const userId = currentUser?.id
  const gym = gymOf(currentUser)
  const goalPlan = useGoalPlans().data?.find((plan) => plan.goal === currentUser?.goal)
  // Asked once per workout, after its first working set. Until then, the last workout's rest, or the
  // goal's shortest one.
  const [lastRest] = useState(loadLastRest)
  const restSeconds = draft.restSeconds ?? lastRest ?? goalPlan?.rest_seconds.min ?? DEFAULT_REST_SECONDS
  const [restSheetOpen, setRestSheetOpen] = useState(false)
  const [afterWarmup, setAfterWarmup] = useState(false)
  const records = new Map(
    useProgressOverview().data?.personal_records.map((record) => [record.exercise_id, record.best_e1rm_kg]),
  )
  const catalog = new Map(useExercises().data?.map((exercise) => [exercise.id, exercise]))
  const completed = completedSetCount(draft)
  const inWorkout = new Set(draft.exercises.map((entry) => entry.exerciseId))
  const swappedEntry = draft.exercises.find((entry) => entry.id === swapping?.entryId)
  // Only while choosing among the alternatives; the search takes over from it.
  const swappedExercise =
    swappedEntry && swapping?.searching === false ? catalog.get(swappedEntry.exerciseId) : undefined
  const total = draft.exercises.reduce((sum, entry) => sum + entry.sets.length, 0)
  // The exercise of the last set ticked off: the rest announces what follows it, not the routine's first.
  const [currentEntryId, setCurrentEntryId] = useState<string>()
  const next = nextPendingSet(draft, currentEntryId)
  const restPush = useRestPushSetting()
  useRestNotification(
    timer.endsAt,
    next &&
      `${next.entry.name} · ${next.set.isWarmup ? 'calentamiento' : `serie ${next.number}`} · ${next.set.reps} × ${formatDecimal(next.set.weightKg)} kg`,
    restPush.status,
  )
  const showRest = (timer.isRunning || timer.ready) && next !== null

  // Rest only when another set follows: after the very last one, the next step is saving.
  const startRest = (entryId: string, setId: string) => {
    setCurrentEntryId(entryId)
    const after = draftReducer(draft, { type: 'toggleDone', entryId, setId })
    if (after === null) {
      return
    }
    const showEntry = (id: string) =>
      carousel.current?.show(after.exercises.findIndex((entry) => entry.id === id))
    // A superset goes straight on to the next exercise of the round, with no rest in between.
    const partner = continuesRound(after, entryId)
    if (partner !== null) {
      timer.stop()
      showEntry(partner.id)
      return
    }
    const next = nextPendingSet(after, entryId)
    if (next !== null) {
      const entry = draft.exercises.find((candidate) => candidate.id === entryId)
      const warmup = entry?.sets.find((set) => set.id === setId)?.isWarmup === true
      // A warm-up barely tires: a short breather is enough before the next set.
      timer.start(warmup ? WARMUP_REST_SECONDS : restSeconds)
      setAfterWarmup(warmup)
      if (!warmup && draft.restSeconds === undefined) {
        setRestSheetOpen(true)
      }
      // After a superset's round, its first exercise (or whatever follows) is ready during the rest.
      if (entry?.superset !== undefined && next.entry.id !== entryId) {
        showEntry(next.entry.id)
      }
    }
  }

  const chooseRest = (seconds: number) => {
    setRestSheetOpen(false)
    dispatch({ type: 'setRest', seconds })
    saveLastRest(seconds)
    timer.setTotal(seconds)
  }

  // Closing the question accepts the time it had marked, so it does not come back after every set.
  const keepRest = () => {
    setRestSheetOpen(false)
    dispatch({ type: 'setRest', seconds: restSeconds })
  }

  // Finishing an exercise slides the next one in with its first set already open. In a superset the
  // round decides where to go (see startRest), so nothing moves here.
  const showNextExercise = (entryId: string) => {
    const index = draft.exercises.findIndex((entry) => entry.id === entryId)
    if (draft.exercises[index]?.superset === undefined && index + 1 < draft.exercises.length) {
      carousel.current?.show(index + 1)
    }
  }

  // The sets were done without logging each one: no rest follows, the workout moves straight on.
  const completeAll = (entryId: string, setIds: string[]) => {
    timer.stop()
    setCurrentEntryId(entryId)
    dispatch({ type: 'markDone', entryId, setIds, done: true })
    const index = draft.exercises.findIndex((entry) => entry.id === entryId)
    if (draft.exercises[index]?.superset === undefined) {
      showNextExercise(entryId)
    } else {
      // In a superset, on to whatever is left of it, or to what follows.
      const after = draftReducer(draft, { type: 'markDone', entryId, setIds, done: true })
      const next = after === null ? null : nextPendingSet(after, entryId)
      if (next !== null) {
        carousel.current?.show(draft.exercises.findIndex((entry) => entry.id === next.entry.id))
      }
    }
    toast.success(`${draft.exercises[index].name}: ${setIds.length} series hechas`, {
      action: {
        label: 'Deshacer',
        onClick: () => {
          dispatch({ type: 'markDone', entryId, setIds, done: false })
          carousel.current?.show(index)
        },
      },
    })
  }

  // The bin sits next to the other buttons, so a removal never happens without a way back.
  const removeExercise = (entryId: string) => {
    const index = draft.exercises.findIndex((entry) => entry.id === entryId)
    if (index === -1) {
      return
    }
    const entry = draft.exercises[index]
    dispatch({ type: 'removeExercise', entryId })
    toast(`${entry.name} quitado`, {
      action: {
        label: 'Deshacer',
        onClick: () => {
          dispatch({ type: 'restoreExercise', entry, index })
          carousel.current?.show(index)
        },
      },
    })
  }

  const swapExercise = async (entryId: string, exercise: Exercise) => {
    setSwapping(null)
    const index = draft.exercises.findIndex((entry) => entry.id === entryId)
    if (index === -1) {
      return
    }
    const original = draft.exercises[index]
    // What was lifted on it last time; never done before (or offline), its sets start without a weight.
    const lastSession = await queryClient.fetchQuery(lastSessionQuery(exercise.id)).catch(() => null)
    const weightsKg =
      lastSession?.sets
        .filter((set) => set.exercise_id === exercise.id && !set.is_warmup)
        .map((set) => set.weight_kg) ?? []
    const replacementId = randomId()
    dispatch({ type: 'swapExercise', entryId, exercise, replacementId, weightsKg })
    // With sets done the original stays, and the replacement comes right after it.
    if (original.sets.some((set) => set.done)) {
      requestAnimationFrame(() => carousel.current?.show(index + 1))
    }
    toast(`${original.name} cambiado por ${exercise.name}`, {
      action: {
        label: 'Deshacer',
        onClick: () => {
          dispatch({ type: 'undoSwap', original, replacementId })
          carousel.current?.show(index)
        },
      },
    })
  }

  const removeSet = (entryId: string, setId: string) => {
    const entry = draft.exercises.find((candidate) => candidate.id === entryId)
    const index = entry?.sets.findIndex((set) => set.id === setId) ?? -1
    if (entry === undefined || index === -1) {
      return
    }
    const set = entry.sets[index]
    dispatch({ type: 'removeSet', entryId, setId })
    const removed = set.isWarmup
      ? `Calentamiento de ${entry.name} quitado`
      : `Serie ${workingSetNumber(entry.sets, index)} de ${entry.name} quitada`
    toast(removed, {
      action: { label: 'Deshacer', onClick: () => dispatch({ type: 'restoreSet', entryId, set, index }) },
    })
  }

  const close = () => {
    timer.stop()
    dispatch({ type: 'discard' })
    navigate('/')
  }

  const finish = () => {
    const payload = toWorkoutPayload(draft, new Date().toISOString())
    saveWorkout.mutate(payload, {
      onSuccess: (saved) => {
        close()
        toast.success('Entreno guardado')
        void celebrateMilestones(saved.id)
      },
      onError: (error) => {
        // No coverage in the gym: the workout waits on the phone and goes up on its own later.
        if (isTransient(error) && userId !== undefined) {
          enqueueWorkout({ ...payload, client_id: draft.clientId }, userId)
          close()
          toast.info('Sin conexión: el entreno se ha quedado en el móvil y se subirá solo cuando vuelva.')
          return
        }
        toast.error(
          error instanceof ApiError && error.status === 401
            ? 'Tu sesión ha caducado. Entra de nuevo para guardar el entreno: sigue guardado en este dispositivo.'
            : 'No se pudo guardar el entreno. El borrador sigue guardado en este dispositivo.',
        )
      },
    })
  }

  const discard = () => {
    if (window.confirm('¿Descartar este entreno? Se perderán las series apuntadas.')) {
      timer.stop()
      dispatch({ type: 'discard' })
    }
  }

  return (
    // A logging flow reads better in one narrow column, whatever the screen. The rest bar must
    // not cover the last buttons, so the column grows by its height while it shows.
    <div className={showRest ? 'mx-auto max-w-2xl space-y-4 pb-40' : 'mx-auto max-w-2xl space-y-4'}>
      {/* The session bar follows the scroll: the count of completed sets stays in sight. */}
      <header
        data-sticky-header
        className="bg-background/90 sticky top-0 z-20 -mx-4 flex items-start justify-between gap-2 px-4 py-3 backdrop-blur lg:-mx-2 lg:px-2"
      >
        <div className="min-w-0 space-y-1">
          <p className="eyebrow">En curso · {formatTime(draft.startedAt)}</p>
          <h1 className="font-heading truncate text-xl font-semibold">
            {draft.routineName ?? 'Entreno libre'}
          </h1>
          {/* Green is for progress made, so a fresh workout starts grey. */}
          {total > 0 && (
            <p
              className={cn(
                'text-sm font-medium tabular-nums',
                completed > 0 ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {completed} de {total} {plural(total, 'serie', 'series')}
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={discard}>
          Descartar
        </Button>
        {total > 0 && (
          <div
            role="progressbar"
            aria-label="Progreso del entreno"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={completed}
            className="bg-muted absolute inset-x-4 bottom-0 h-1 overflow-hidden rounded-full lg:inset-x-2"
          >
            <div
              className="bg-primary h-full rounded-full transition-[width] duration-300"
              style={{ width: `${(completed / total) * 100}%` }}
            />
          </div>
        )}
      </header>

      {draft.exercises.length === 0 && (
        <p className="text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
          Añade tu primer ejercicio para empezar.
        </p>
      )}

      {draft.exercises.length > 0 && (
        <ExerciseCarousel ref={carousel} exercises={draft.exercises}>
          {(entry) => (
            <ExerciseCard
              entry={entry}
              exercise={catalog.get(entry.exerciseId)}
              gym={gym}
              supersetWith={draft.exercises
                .filter(
                  (other) =>
                    other.superset !== undefined &&
                    other.superset === entry.superset &&
                    other.id !== entry.id,
                )
                .map((other) => other.name)}
              dispatch={dispatch}
              bestE1rmKg={records.get(entry.exerciseId)}
              onSetCompleted={(setId) => startRest(entry.id, setId)}
              onExerciseCompleted={() => showNextExercise(entry.id)}
              onCompleteAll={(setIds) => completeAll(entry.id, setIds)}
              onRemove={() => removeExercise(entry.id)}
              onSwap={() => setSwapping({ entryId: entry.id, searching: false })}
              onRemoveSet={(setId) => removeSet(entry.id, setId)}
            />
          )}
        </ExerciseCarousel>
      )}

      <Button
        variant="outline"
        size="lg"
        className="h-12 w-full text-base"
        onClick={() => setPickerOpen(true)}
      >
        <PlusIcon />
        Añadir ejercicio
      </Button>

      <div className="space-y-2">
        <Label htmlFor="workout-notes">Notas</Label>
        <Textarea
          id="workout-notes"
          value={draft.notes}
          placeholder="Sensaciones, molestias, cambios…"
          onChange={(event) => dispatch({ type: 'setNotes', notes: event.target.value })}
        />
      </div>

      <Button
        size="lg"
        className="h-12 w-full text-base"
        disabled={completed === 0 || saveWorkout.isPending}
        onClick={finish}
      >
        {saveWorkout.isPending ? 'Guardando…' : 'Terminar y guardar'}
      </Button>

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(exercise) => {
          dispatch({ type: 'addExercise', exercise })
          setPickerOpen(false)
          // Once its slide is rendered, bring the new exercise into view.
          const index = draft.exercises.length
          requestAnimationFrame(() => carousel.current?.show(index))
        }}
      />

      <SwapExerciseSheet
        exercise={swappedExercise ?? null}
        exclude={inWorkout}
        onSelect={(exercise) => swapping && void swapExercise(swapping.entryId, exercise)}
        onSearch={() => swapping && setSwapping({ ...swapping, searching: true })}
        onClose={() => setSwapping(null)}
      />
      <ExercisePicker
        open={swapping?.searching === true}
        onOpenChange={(open) => !open && setSwapping(null)}
        title="Cambiar ejercicio"
        selectLabel="Cambiar por este"
        onSelect={(exercise) => swapping && void swapExercise(swapping.entryId, exercise)}
      />

      <RestTimeSheet open={restSheetOpen} selected={restSeconds} onSelect={chooseRest} onClose={keepRest} />

      {showRest && (
        <RestBar
          remaining={timer.remaining}
          duration={timer.duration}
          ready={timer.ready}
          next={{
            exerciseName: next.entry.name,
            number: next.number,
            isWarmup: next.set.isWarmup,
            reps: next.set.reps,
            weightKg: next.set.weightKg,
          }}
          onAdjust={timer.addSeconds}
          onSkip={timer.stop}
          chosenSeconds={afterWarmup ? null : restSeconds}
          onChangeRest={() => setRestSheetOpen(true)}
          notification={restPush.status}
          onEnableNotification={() => {
            restPush.enable().catch(() => toast.error('No se pudieron activar los avisos. Prueba otra vez.'))
          }}
          installable={needsIosInstall()}
        />
      )}
    </div>
  )
}
