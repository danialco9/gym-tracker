import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { User } from '@/lib/types'
import { mockApi } from '@/test/mock-api'
import { renderRoute } from '@/test/render'
import { chooseRest } from '@/test/rest'
import { DRAFT_STORAGE_KEY, loadDraft, type WorkoutDraft } from './draft'
import { REST_STORAGE_KEY } from './rest-choice'

const QUESTION = '¿Cuánto quieres descansar?'

const USER: User = {
  id: 1,
  email: 'dani@example.com',
  goal: 'build_muscle',
  nickname: null,
  sex: null,
  created_at: '2026-09-15T10:00:00Z',
}

const GOAL_PLANS = [
  {
    goal: 'build_muscle',
    compound_reps: { min: 6, max: 10 },
    isolation_reps: { min: 8, max: 12 },
    rpe: { min: 8, max: 9 },
    rest_seconds: { min: 120, max: 180 },
    weekly_hard_sets: { min: 12, max: 20 },
  },
]

const set = (id: string, isWarmup = false) => ({
  id,
  reps: 8,
  weightKg: 100,
  rpe: null,
  isWarmup,
  done: false,
})

function startWith(sets: ReturnType<typeof set>[], restSeconds?: number) {
  const draft: WorkoutDraft = {
    clientId: '8f14e45f-ceea-467a-9575-0e1f3c9b7a01',
    routineId: null,
    routineName: 'Fuerza',
    startedAt: '2026-09-15T16:00:00.000Z',
    notes: '',
    exercises: [{ id: 'squat', exerciseId: 11, name: 'Sentadilla con barra', targets: [], sets }],
    restSeconds,
  }
  window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
  mockApi({
    'GET /auth/me': { body: USER },
    'GET /progress/goals': { body: GOAL_PLANS },
    'GET /progress/overview': { body: { personal_records: [] } },
    'GET /exercises': { body: [] },
  })
  return renderRoute('/entrenar')
}

const THREE_SETS = [set('s1'), set('s2'), set('s3')]

describe('How long to rest', () => {
  it("is asked after the first set, with the goal's rest marked, and not again", async () => {
    const { user } = startWith(THREE_SETS)

    await user.click(await screen.findByRole('button', { name: 'Hecho, serie 1' }))

    const question = await screen.findByRole('dialog', { name: QUESTION })
    expect(within(question).getByRole('button', { pressed: true })).toHaveTextContent('2:00')

    await chooseRest(user, '3:00')

    // The time spent choosing counts: the rest began with the set.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/3:00|2:5\d/)
    expect(window.localStorage.getItem(REST_STORAGE_KEY)).toBe('180')

    await user.click(screen.getByRole('button', { name: 'Saltar descanso' }))
    await user.click(screen.getByRole('button', { name: 'Hecho, serie 2' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/3:00|2:5\d/)
  })

  it('marks the time of the last workout', async () => {
    window.localStorage.setItem(REST_STORAGE_KEY, '60')
    const { user } = startWith(THREE_SETS)

    await user.click(await screen.findByRole('button', { name: 'Hecho, serie 1' }))

    const question = await screen.findByRole('dialog', { name: QUESTION })
    expect(within(question).getByRole('button', { pressed: true })).toHaveTextContent('1:00')
  })

  it('keeps the marked time when closed without choosing', async () => {
    const { user } = startWith(THREE_SETS)

    await user.click(await screen.findByRole('button', { name: 'Hecho, serie 1' }))
    await user.click(await screen.findByRole('button', { name: 'Cerrar' }))

    expect(screen.getByRole('timer')).toHaveTextContent(/2:00|1:5\d/)
    expect(loadDraft()?.restSeconds).toBe(120)
    // Nothing was chosen, so there is nothing to remember for the next workout.
    expect(window.localStorage.getItem(REST_STORAGE_KEY)).toBeNull()
  })

  it('waits for the first working set: a warm-up keeps its short rest', async () => {
    const { user } = startWith([set('w1', true), set('s1'), set('s2')])

    await user.click(await screen.findByRole('button', { name: 'Hecho, calentamiento' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/1:00|0:5\d/)
    expect(screen.queryByRole('button', { name: /Entre series/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hecho, serie 1' }))

    expect(await screen.findByRole('dialog', { name: QUESTION })).toBeInTheDocument()
  })

  it('can be changed from the rest bar', async () => {
    const { user } = startWith(THREE_SETS, 90)

    await user.click(await screen.findByRole('button', { name: 'Hecho, serie 1' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Entre series: 1:30 · Cambiar' }))
    await chooseRest(user, '4:00')

    expect(screen.getByRole('timer')).toHaveTextContent(/4:00|3:5\d/)
    expect(screen.getByRole('button', { name: 'Entre series: 4:00 · Cambiar' })).toBeInTheDocument()
  })
})
