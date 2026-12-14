import { z } from 'zod'
import { randomId } from '@/lib/id'
import type { Exercise, MuscleGroup, PlannedSet, Routine, RoutineExercise, WorkoutIn } from '@/lib/types'
import { warmupSets } from './warmup'

export const WEIGHT_STEP_KG = 2.5
export const DRAFT_STORAGE_KEY = 'gym-tracker:workout-draft:v1'

const MAX_REPS = 200
const MAX_WEIGHT_KG = 1000
const DEFAULT_REPS = 10

const draftSetSchema = z.object({
  id: z.string(),
  reps: z.number().int().min(0).max(MAX_REPS),
  weightKg: z.number().min(0).max(MAX_WEIGHT_KG),
  rpe: z.number().min(1).max(10).nullable(),
  isWarmup: z.boolean(),
  done: z.boolean(),
})

const plannedSetSchema = z.object({
  reps: z.number().int().nullable(),
  weightKg: z.number().nullable(),
})

const draftExerciseSchema = z.object({
  id: z.string(),
  exerciseId: z.number().int(),
  name: z.string(),
  // The routine's planned sets, shown as the target. Drafts saved before per-set plans have none.
  targets: z.array(plannedSetSchema).default([]),
  sets: z.array(draftSetSchema),
  // Exercises next to each other with the same id are a superset: their sets alternate, with the
  // rest after the round. None for an exercise on its own, and in drafts saved before supersets.
  superset: z.string().optional(),
})

const workoutDraftSchema = z.object({
  // Sent as the workout's client id: however many times it is sent, the server saves it once.
  // Drafts saved before the offline queue have none and get one when they are read back.
  clientId: z.string().default(() => randomId()),
  routineId: z.number().int().nullable(),
  routineName: z.string().nullable(),
  startedAt: z.iso.datetime({ offset: true }),
  notes: z.string(),
  exercises: z.array(draftExerciseSchema),
  // The rest between sets chosen for this workout; none until it has been asked.
  restSeconds: z.number().int().positive().optional(),
})

export type DraftSet = z.infer<typeof draftSetSchema>
export type DraftExercise = z.infer<typeof draftExerciseSchema>
export type WorkoutDraft = z.infer<typeof workoutDraftSchema>

type SetChanges = Partial<Pick<DraftSet, 'reps' | 'weightKg' | 'rpe' | 'isWarmup'>>

/** An exercise read from a dictation, already resolved to a catalog exercise. */
export interface DictatedEntry {
  exerciseId: number
  name: string
  sets: { reps: number | null; weightKg: number | null; rpe: number | null }[]
}

export type DraftAction =
  | {
      type: 'start'
      startedAt: string
      routine?: Routine
      /** Suggested sets per exercise id, prefilled instead of the routine's plan. */
      suggestions?: ReadonlyMap<number, PlannedSet[]>
      /** The deload week of a training block: the routine's plan counts half its sets. */
      deload?: boolean
    }
  | { type: 'startDictated'; startedAt: string; entries: DictatedEntry[] }
  | { type: 'addExercise'; exercise: Pick<Exercise, 'id' | 'name'> }
  | { type: 'removeExercise'; entryId: string }
  /**
   * Swaps an exercise for another, in its place: the sets still to do move to it, with ``weightsKg``
   * (what was lifted on it last time, set by set) as their weights. Sets already done stay with the
   * original, followed by the replacement.
   */
  | {
      type: 'swapExercise'
      entryId: string
      exercise: Pick<Exercise, 'id' | 'name'>
      replacementId: string
      weightsKg: readonly number[]
    }
  /** Undoes a swap: the original exercise is back as it was, and its replacement is gone. */
  | { type: 'undoSwap'; original: DraftExercise; replacementId: string }
  | { type: 'addSet'; entryId: string }
  | { type: 'updateSet'; entryId: string; setId: string; changes: SetChanges }
  | { type: 'adjustSet'; entryId: string; setId: string; field: 'reps' | 'weightKg'; delta: number }
  | { type: 'toggleDone'; entryId: string; setId: string }
  /** Ticks (or, to undo, unticks) several sets of one exercise at once. */
  | { type: 'markDone'; entryId: string; setIds: readonly string[]; done: boolean }
  | { type: 'removeSet'; entryId: string; setId: string }
  /** Puts a removed exercise or set back where it was, to undo a removal. */
  | { type: 'restoreExercise'; entry: DraftExercise; index: number }
  | { type: 'restoreSet'; entryId: string; set: DraftSet; index: number }
  | { type: 'setNotes'; notes: string }
  | { type: 'setRest'; seconds: number }
  | { type: 'discard' }

const newId = randomId

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function normalizeChanges(changes: SetChanges): SetChanges {
  const normalized = { ...changes }
  if (normalized.reps !== undefined) {
    normalized.reps = clamp(Math.round(normalized.reps), 0, MAX_REPS)
  }
  if (normalized.weightKg !== undefined) {
    normalized.weightKg = clamp(Math.round(normalized.weightKg * 100) / 100, 0, MAX_WEIGHT_KG)
  }
  if (normalized.rpe !== undefined && normalized.rpe !== null) {
    normalized.rpe = clamp(Math.round(normalized.rpe * 2) / 2, 1, 10)
  }
  return normalized
}

function newSet(template?: Pick<DraftSet, 'reps' | 'weightKg' | 'rpe'>): DraftSet {
  return {
    id: newId(),
    reps: template?.reps ?? DEFAULT_REPS,
    weightKg: template?.weightKg ?? 0,
    rpe: template?.rpe ?? null,
    isWarmup: false,
    done: false,
  }
}

/** The deload week keeps the first half of the sets, rounded up so a single set stays. */
export const deloadSets = <T>(sets: readonly T[]): T[] => sets.slice(0, Math.ceil(sets.length / 2))

/**
 * The routine exercises the workout warms up: the first multi-joint lift of each muscle. Once the
 * squat has warmed up the quads, the leg press after it needs no ramp of its own.
 */
function warmedUpIds(routine: Routine): Set<number> {
  const muscles = new Set<MuscleGroup>()
  const ids = new Set<number>()
  for (const item of routine.exercises) {
    if (item.exercise.is_compound && !muscles.has(item.exercise.muscle_group)) {
      muscles.add(item.exercise.muscle_group)
      ids.add(item.id)
    }
  }
  return ids
}

/**
 * The superset id of each routine exercise, by position: the same for the exercises joined to the
 * next one and the one that closes the run, undefined for the rest.
 */
function supersetIds(routine: Routine): (string | undefined)[] {
  const ids: (string | undefined)[] = []
  routine.exercises.forEach((item, index) => {
    const joinedToPrevious = index > 0 && routine.exercises[index - 1]!.superset_with_next
    if (joinedToPrevious) {
      ids.push(ids[index - 1])
    } else {
      ids.push(item.superset_with_next && index < routine.exercises.length - 1 ? newId() : undefined)
    }
  })
  return ids
}

function entryFromRoutine(
  item: RoutineExercise,
  suggested: PlannedSet[] = [],
  deload = false,
  warmUp = false,
): DraftExercise {
  const planned = item.sets.map((set) => ({
    reps: set.target_reps,
    weightKg: set.target_weight_kg,
  }))
  const targets = deload ? deloadSets(planned) : planned
  // A suggestion for today wins over the routine's plan, which stays shown as the target.
  const prefill =
    suggested.length > 0 ? suggested.map((set) => ({ reps: set.reps, weightKg: set.weight_kg })) : targets
  // Each planned set is prefilled with its own reps and weight.
  const sets =
    prefill.length === 0
      ? [newSet()]
      : prefill.map((set) =>
          newSet({ reps: set.reps ?? DEFAULT_REPS, weightKg: set.weightKg ?? 0, rpe: null }),
        )
  // The warm-up ramps up to the first working set, ahead of it.
  const warmups = warmUp
    ? warmupSets(sets[0]!.weightKg, item.exercise.equipment).map((set) => ({
        ...newSet({ ...set, rpe: null }),
        isWarmup: true,
      }))
    : []
  return {
    id: newId(),
    exerciseId: item.exercise.id,
    name: item.exercise.name,
    targets,
    sets: [...warmups, ...sets],
  }
}

function swapEntry(
  entry: DraftExercise,
  action: Extract<DraftAction, { type: 'swapExercise' }>,
): DraftExercise[] {
  const done = entry.sets.filter((set) => set.done)
  // The targets are the working sets': warm-ups take none.
  const workingDone = done.filter((set) => !set.isWarmup).length
  const replacement: DraftExercise = {
    id: action.replacementId,
    exerciseId: action.exercise.id,
    name: action.exercise.name,
    // It takes the exercise's place in its superset, too.
    ...(entry.superset === undefined ? {} : { superset: entry.superset }),
    // The plan's reps still apply to the sets left; its weights were for the other exercise.
    targets: entry.targets.slice(workingDone).map((target) => ({ reps: target.reps, weightKg: null })),
    // Warm-ups still to do were weighed for the other exercise, so they stay behind.
    sets: entry.sets
      .filter((set) => !set.done && !set.isWarmup)
      .map((set, index) => ({
        ...set,
        weightKg: action.weightsKg[index] ?? action.weightsKg.at(-1) ?? 0,
        rpe: null,
      })),
  }
  if (done.length === 0) {
    return [replacement]
  }
  return [{ ...entry, targets: entry.targets.slice(0, workingDone), sets: done }, replacement]
}

function updateEntry(
  draft: WorkoutDraft,
  entryId: string,
  update: (entry: DraftExercise) => DraftExercise,
): WorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((entry) => (entry.id === entryId ? update(entry) : entry)),
  }
}

function updateSet(
  draft: WorkoutDraft,
  entryId: string,
  setId: string,
  update: (set: DraftSet) => DraftSet,
): WorkoutDraft {
  return updateEntry(draft, entryId, (entry) => ({
    ...entry,
    sets: entry.sets.map((set) => (set.id === setId ? update(set) : set)),
  }))
}

export function draftReducer(draft: WorkoutDraft | null, action: DraftAction): WorkoutDraft | null {
  if (action.type === 'start') {
    const warmedUp = action.routine === undefined ? new Set<number>() : warmedUpIds(action.routine)
    const supersets = action.routine === undefined ? [] : supersetIds(action.routine)
    return {
      clientId: newId(),
      routineId: action.routine?.id ?? null,
      routineName: action.routine?.name ?? null,
      startedAt: action.startedAt,
      notes: '',
      exercises:
        action.routine?.exercises.map((item, index) => ({
          ...entryFromRoutine(
            item,
            action.suggestions?.get(item.exercise.id),
            action.deload,
            warmedUp.has(item.id),
          ),
          ...(supersets[index] === undefined ? {} : { superset: supersets[index] }),
        })) ?? [],
    }
  }
  if (action.type === 'startDictated') {
    return {
      clientId: newId(),
      routineId: null,
      routineName: null,
      startedAt: action.startedAt,
      notes: '',
      exercises: action.entries.map((entry) => ({
        id: newId(),
        exerciseId: entry.exerciseId,
        name: entry.name,
        targets: [],
        // What the text did not say keeps the usual defaults, ready to adjust on the set itself.
        sets: entry.sets.map((set) =>
          newSet({ reps: set.reps ?? DEFAULT_REPS, weightKg: set.weightKg ?? 0, rpe: set.rpe }),
        ),
      })),
    }
  }
  if (action.type === 'discard' || draft === null) {
    return null
  }

  switch (action.type) {
    case 'addExercise':
      return {
        ...draft,
        exercises: [
          ...draft.exercises,
          {
            id: newId(),
            exerciseId: action.exercise.id,
            name: action.exercise.name,
            targets: [],
            sets: [newSet()],
          },
        ],
      }
    case 'removeExercise':
      return { ...draft, exercises: draft.exercises.filter((entry) => entry.id !== action.entryId) }
    case 'swapExercise':
      return {
        ...draft,
        exercises: draft.exercises.flatMap((entry) =>
          entry.id === action.entryId ? swapEntry(entry, action) : [entry],
        ),
      }
    case 'undoSwap': {
      // With sets done, the original stayed next to its replacement; otherwise the replacement took its place.
      const split = draft.exercises.some((entry) => entry.id === action.original.id)
      return {
        ...draft,
        exercises: draft.exercises.flatMap((entry) => {
          if (entry.id === action.replacementId) {
            return split ? [] : [action.original]
          }
          return [entry.id === action.original.id ? action.original : entry]
        }),
      }
    }
    case 'addSet':
      return updateEntry(draft, action.entryId, (entry) => ({
        ...entry,
        sets: [...entry.sets, newSet(entry.sets.at(-1))],
      }))
    case 'updateSet':
      return updateSet(draft, action.entryId, action.setId, (set) => ({
        ...set,
        ...normalizeChanges(action.changes),
      }))
    case 'adjustSet':
      return updateSet(draft, action.entryId, action.setId, (set) => {
        const changes =
          action.field === 'reps'
            ? { reps: set.reps + action.delta }
            : { weightKg: set.weightKg + action.delta }
        return { ...set, ...normalizeChanges(changes) }
      })
    case 'toggleDone':
      return updateSet(draft, action.entryId, action.setId, (set) => ({ ...set, done: !set.done }))
    case 'markDone':
      return updateEntry(draft, action.entryId, (entry) => ({
        ...entry,
        sets: entry.sets.map((set) => (action.setIds.includes(set.id) ? { ...set, done: action.done } : set)),
      }))
    case 'removeSet':
      return updateEntry(draft, action.entryId, (entry) => ({
        ...entry,
        sets: entry.sets.filter((set) => set.id !== action.setId),
      }))
    case 'restoreExercise':
      return { ...draft, exercises: draft.exercises.toSpliced(action.index, 0, action.entry) }
    case 'restoreSet':
      return updateEntry(draft, action.entryId, (entry) => ({
        ...entry,
        sets: entry.sets.toSpliced(action.index, 0, action.set),
      }))
    case 'setNotes':
      return { ...draft, notes: action.notes }
    case 'setRest':
      return { ...draft, restSeconds: action.seconds }
  }
}

export function completedSetCount(draft: WorkoutDraft): number {
  return draft.exercises.reduce((total, entry) => total + entry.sets.filter((set) => set.done).length, 0)
}

/** The set to do next, in order: the first one not ticked off, with its 1-based number. */
export function nextPendingSet(
  draft: WorkoutDraft,
  fromEntryId?: string,
): { entry: DraftExercise; set: DraftSet; number: number } | null {
  // The routine order is only a suggestion: when a machine is taken, the workout goes on from the
  // exercise in hand, then the ones after it, and wraps round to those skipped.
  const found = draft.exercises.findIndex((entry) => entry.id === fromEntryId)
  const start = Math.max(0, found)
  const ordered = [...draft.exercises.slice(start), ...draft.exercises.slice(0, start)]
  // Coming from a superset, its round goes first: the exercises after this one, then back to its
  // start. With no exercise in hand yet, the workout simply begins at the top.
  const { after, from } = found === -1 ? { after: [], from: [] } : supersetRound(draft.exercises, found)
  const round = [...after, ...from]
  for (const entry of [...round, ...ordered.filter((other) => !round.includes(other))]) {
    const index = entry.sets.findIndex((set) => !set.done)
    if (index !== -1) {
      return { entry, set: entry.sets[index], number: workingSetNumber(entry.sets, index) }
    }
  }
  return null
}

/**
 * The superset of the exercise at ``index``: the ones ``after`` it, which finish this round, and those
 * ``from`` the start of the superset up to it included, which begin the next. Both empty for an
 * exercise on its own.
 */
function supersetRound(
  exercises: readonly DraftExercise[],
  index: number,
): { after: DraftExercise[]; from: DraftExercise[] } {
  const superset = exercises[index]?.superset
  if (superset === undefined) {
    return { after: [], from: [] }
  }
  let first = index
  while (first > 0 && exercises[first - 1]!.superset === superset) first--
  let last = index
  while (last < exercises.length - 1 && exercises[last + 1]!.superset === superset) last++
  return { after: exercises.slice(index + 1, last + 1), from: exercises.slice(first, index + 1) }
}

/**
 * The exercise to go to with no rest after logging a set of ``entryId``: the next one of its superset
 * still with sets to do, in this same round. Null when the round is over (or there is no superset),
 * which is when the rest comes.
 */
export function continuesRound(draft: WorkoutDraft, entryId: string): DraftExercise | null {
  const index = draft.exercises.findIndex((entry) => entry.id === entryId)
  const { after } = supersetRound(draft.exercises, index)
  return after.find((entry) => entry.sets.some((set) => !set.done)) ?? null
}

/** The number a set goes by: working sets count from 1, warm-ups ahead of them do not count. */
export function workingSetNumber(sets: readonly DraftSet[], index: number): number {
  return sets.slice(0, index + 1).filter((set) => !set.isWarmup).length
}

/** Builds the API payload with only completed sets, numbering sets per exercise. */
export function toWorkoutPayload(draft: WorkoutDraft, endedAt: string): WorkoutIn {
  const setNumbers = new Map<number, number>()
  const sets = draft.exercises.flatMap((entry) =>
    entry.sets
      .filter((set) => set.done)
      .map((set) => {
        const setNumber = (setNumbers.get(entry.exerciseId) ?? 0) + 1
        setNumbers.set(entry.exerciseId, setNumber)
        return {
          exercise_id: entry.exerciseId,
          set_number: setNumber,
          reps: set.reps,
          weight_kg: set.weightKg,
          rpe: set.rpe,
          is_warmup: set.isWarmup,
        }
      }),
  )
  return {
    client_id: draft.clientId,
    routine_id: draft.routineId,
    started_at: draft.startedAt,
    ended_at: endedAt,
    notes: draft.notes.trim() || null,
    sets,
  }
}

export function loadDraft(storage?: Storage): WorkoutDraft | null {
  try {
    const raw = (storage ?? window.localStorage).getItem(DRAFT_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = workoutDraftSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function saveDraft(draft: WorkoutDraft | null, storage?: Storage): void {
  try {
    const target = storage ?? window.localStorage
    if (draft === null) {
      target.removeItem(DRAFT_STORAGE_KEY)
    } else {
      target.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    }
  } catch {
    // Storage can be unavailable (private mode, quota): the draft then lives only in memory.
  }
}
