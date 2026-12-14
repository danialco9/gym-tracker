import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ProgressOverview, Routine, User } from '@/lib/types'
import { mockApi } from '@/test/mock-api'
import { renderRoute } from '@/test/render'
import { chooseRest } from '@/test/rest'

const USER: User = {
  id: 1,
  email: 'dani@example.com',
  goal: 'build_muscle',
  nickname: null,
  sex: null,
  created_at: '2026-09-15T10:00:00Z',
}

const LEG_DAY: Routine = {
  id: 7,
  name: 'Pierna',
  description: null,
  created_at: '2026-09-15T10:00:00Z',
  exercises: [
    {
      id: 1,
      position: 1,
      superset_with_next: false,
      sets: [1, 2, 3].map((setNumber) => ({
        set_number: setNumber,
        target_reps: 8,
        target_weight_kg: 60,
        target_rpe: null,
      })),
      exercise: {
        id: 11,
        slug: 'back-squat',
        name: 'Sentadilla con barra',
        muscle_group: 'quads',
        secondary_muscles: ['glutes'],
        equipment: 'barbell',
        is_custom: false,
        is_compound: false,
      },
    },
    {
      id: 2,
      position: 2,
      superset_with_next: false,
      sets: [1, 2].map((setNumber) => ({
        set_number: setNumber,
        target_reps: 12,
        target_weight_kg: 30,
        target_rpe: null,
      })),
      exercise: {
        id: 20,
        slug: 'lying-leg-curl',
        name: 'Curl femoral tumbado',
        muscle_group: 'hamstrings',
        secondary_muscles: [],
        equipment: 'machine',
        is_custom: false,
        is_compound: false,
      },
    },
  ],
}

const OVERVIEW: ProgressOverview = {
  activity: {
    workouts_total: 8,
    workouts_this_week: 2,
    workouts_last_7_days: 2,
    workouts_last_28_days: 8,
    last_workout_on: '2026-10-15',
  },
  recommendations: [
    {
      exercise_id: 11,
      exercise_name: 'Sentadilla con barra',
      action: 'increase_load',
      reason: 'targets_hit',
      increment_kg: 5,
      last_performed_on: '2026-10-15',
      last_sets: [1, 2, 3].map(() => ({ reps: 8, weight_kg: 60, rpe: 7 })),
      target_sets: [1, 2, 3].map(() => ({ reps: 8, weight_kg: 60 })),
      suggested_sets: [1, 2, 3].map(() => ({ reps: 8, weight_kg: 65 })),
      rep_range: null,
    },
  ],
  personal_records: [],
  weekly_volume: [],
  week_sets: [],
  week_overload: [],
  volume_advice: [
    {
      muscle_group: 'hamstrings',
      average_hard_sets: 4,
      status: 'low',
      weeks: 4,
      min_hard_sets: 12,
      max_hard_sets: 20,
    },
    {
      muscle_group: 'chest',
      average_hard_sets: 2,
      status: 'low',
      weeks: 4,
      min_hard_sets: 12,
      max_hard_sets: 20,
    },
  ],
  body_weight: { entries: [], weekly_change_kg: null },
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

beforeEach(() => {
  window.localStorage.clear()
})

describe("Today's plan", () => {
  it('shows what to do with each exercise and starts with the suggested weights', async () => {
    mockApi({
      'GET /auth/me': { body: USER },
      'GET /routines': { body: [LEG_DAY] },
      'GET /progress/overview': { body: OVERVIEW },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))

    expect(screen.getByRole('heading', { name: 'Pierna' })).toBeInTheDocument()
    expect(await screen.findByText('Ganar músculo · RIR 1–2 · descanso 2–3 min')).toBeInTheDocument()
    const exercises = screen.getByRole('list', { name: 'Ejercicios de hoy' })
    const squat = within(exercises).getByText('Sentadilla con barra').closest('li')!
    expect(within(squat).getByText('Sube el peso')).toBeInTheDocument()
    expect(within(squat).getByText('3 × 8 · 65 kg')).toBeInTheDocument()
    const curl = within(exercises).getByText('Curl femoral tumbado').closest('li')!
    expect(within(curl).getByText('Según tu rutina')).toBeInTheDocument()
    expect(within(curl).getByText('2 × 12 · 30 kg')).toBeInTheDocument()
    // Only the muscles this routine trains.
    expect(screen.getByText('Isquiotibiales:')).toBeInTheDocument()
    expect(screen.queryByText('Pecho:')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Empezar con este plan' }))

    const weights = await screen.findAllByRole('textbox', { name: 'Peso (kg)' })
    // The squat takes the suggestion; the curl, with none, keeps the routine's plan.
    expect(weights.map((input) => (input as HTMLInputElement).value)).toEqual(['65', '30'])
  })

  it('halves the sets in the deload week of a training block', async () => {
    mockApi({
      'GET /auth/me': {
        body: { ...USER, block_weeks: 4, block: { week: 4, weeks: 4, is_deload: true } },
      },
      'GET /routines': { body: [LEG_DAY] },
      'GET /progress/overview': {
        body: {
          ...OVERVIEW,
          recommendations: [
            {
              ...OVERVIEW.recommendations[0],
              action: 'hold',
              reason: 'deload_week',
              suggested_sets: [1, 2].map(() => ({ reps: 8, weight_kg: 60 })),
            },
          ],
        },
      },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))

    expect(screen.getByText('Semana de descarga')).toBeInTheDocument()
    const exercises = screen.getByRole('list', { name: 'Ejercicios de hoy' })
    const squat = within(exercises).getByText('Sentadilla con barra').closest('li')!
    expect(await within(squat).findByText('2 × 8 · 60 kg')).toBeInTheDocument()
    expect(within(squat).getByText('Mitad de series, mismo peso')).toBeInTheDocument()
    // Without a suggestion, the routine's own plan is halved too.
    const curl = within(exercises).getByText('Curl femoral tumbado').closest('li')!
    expect(within(curl).getByText('1 × 12 · 30 kg')).toBeInTheDocument()
    // Adding sets is not this week's advice.
    expect(screen.queryByText('Isquiotibiales:')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Empezar con este plan' }))

    expect(await screen.findByText('Objetivo: 2 × 8 · 60 kg')).toBeInTheDocument()
    expect(screen.getByText('Objetivo: 1 × 12 · 30 kg')).toBeInTheDocument()
  })

  it("adds a set where the block's climbing target asks for more", async () => {
    const week = (muscle: 'quads' | 'hamstrings', lastWeek: number) => ({
      muscle_group: muscle,
      hard_sets: 0,
      min_hard_sets: 12,
      max_hard_sets: 20,
      target_hard_sets: 15,
      last_week_hard_sets: lastWeek,
    })
    mockApi({
      'GET /auth/me': {
        body: {
          ...USER,
          block_weeks: 5,
          block: { week: 2, weeks: 5, is_deload: false, target_hard_sets: 15 },
        },
      },
      'GET /routines': { body: [LEG_DAY] },
      'GET /progress/overview': {
        // Quads fell short of this week's 15 sets; hamstrings already did enough.
        body: { ...OVERVIEW, week_sets: [week('quads', 8), week('hamstrings', 16)] },
      },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))

    expect(await screen.findByText('Esta semana sube el volumen')).toBeInTheDocument()
    const exercises = screen.getByRole('list', { name: 'Ejercicios de hoy' })
    const squat = within(exercises).getByText('Sentadilla con barra').closest('li')!
    expect(within(squat).getByText('4 × 8 · 65 kg')).toBeInTheDocument()
    expect(within(squat).getByText(/\+1 serie esta semana/)).toBeInTheDocument()
    const curl = within(exercises).getByText('Curl femoral tumbado').closest('li')!
    expect(within(curl).getByText('2 × 12 · 30 kg')).toBeInTheDocument()
    expect(within(curl).queryByText(/\+1 serie/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Empezar con este plan' }))

    // The workout starts with four squat sets.
    expect(await screen.findByText('0/4')).toBeInTheDocument()
  })

  it('starts a multi-joint lift with its warm-ups and a short rest after them', async () => {
    const [squat, curl] = LEG_DAY.exercises
    const routine: Routine = {
      ...LEG_DAY,
      exercises: [{ ...squat, exercise: { ...squat.exercise, is_compound: true } }, curl],
    }
    mockApi({
      'GET /auth/me': { body: USER },
      'GET /routines': { body: [routine] },
      'GET /progress/overview': { body: OVERVIEW },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))
    await user.click(await screen.findByRole('button', { name: 'Empezar con este plan' }))

    // 65 kg suggested: 25, 40 and 52.5 kg ahead of the three working sets.
    expect(await screen.findByText('0/6')).toBeInTheDocument()
    expect(screen.getByText('Calentamiento')).toBeInTheDocument()
    expect((screen.getAllByRole('textbox', { name: 'Peso (kg)' })[0] as HTMLInputElement).value).toBe('25')

    await user.click(screen.getAllByRole('button', { name: 'Hecho, calentamiento' })[0])

    expect(screen.getByRole('timer')).toHaveTextContent('1:00')
    expect(screen.getByRole('region', { name: 'Descanso' })).toHaveTextContent(
      'Sentadilla con barra · calentamiento',
    )
  })

  it("says what to load on each side of the bar, with the user's own bar and plates", async () => {
    const [squat, curl] = LEG_DAY.exercises
    mockApi({
      'GET /auth/me': { body: { ...USER, bar_kg: 15, plates_kg: [20, 10, 5, 2.5] } },
      'GET /routines': { body: [LEG_DAY] },
      'GET /exercises': { body: [squat.exercise, curl.exercise] },
      'GET /progress/overview': { body: OVERVIEW },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))
    await user.click(await screen.findByRole('button', { name: 'Empezar con este plan' }))

    // 65 kg on a 15 kg bar: 25 kg a side, as 20 + 5.
    expect(await screen.findByText('Por lado: 20 + 5 · barra 15 kg')).toBeInTheDocument()
    // The leg curl is a machine: no plates to work out.
    expect(screen.getAllByText(/Por lado/)).toHaveLength(1)
    // 67.5 kg needs 26.25 kg a side, which these plates cannot make.
    await user.click(screen.getAllByRole('button', { name: 'Aumentar peso (kg)' })[0])
    expect(screen.getByText('No cuadra con tus discos: 65 o 70 kg')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Aumentar peso (kg)' })[0])
    expect(screen.getByText('Por lado: 20 + 5 + 2,5 · barra 15 kg')).toBeInTheDocument()
  })

  it('alternates a superset, resting only after the round', async () => {
    const [squat, curl] = LEG_DAY.exercises
    const routine: Routine = { ...LEG_DAY, exercises: [{ ...squat, superset_with_next: true }, curl] }
    mockApi({
      'GET /auth/me': { body: USER },
      'GET /routines': { body: [routine] },
      'GET /progress/overview': { body: OVERVIEW },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))

    // Today's plan already says which go together.
    const plan = screen.getByRole('list', { name: 'Ejercicios de hoy' })
    const planSquat = within(plan).getByText('Sentadilla con barra').closest('li')!
    expect(within(planSquat).getByText('Superserie con Curl femoral tumbado')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Empezar con este plan' }))

    expect(await screen.findByText('Superserie con Curl femoral tumbado')).toBeInTheDocument()
    expect(screen.getByText('Superserie con Sentadilla con barra')).toBeInTheDocument()

    // The squat's first set: straight on to the curl, no rest.
    const [squatDone, curlDone] = screen.getAllByRole('button', { name: 'Hecho, serie 1' })
    await user.click(squatDone)
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()

    // The curl closes the round: now the rest, with the squat next.
    await user.click(curlDone)
    await chooseRest(user, '2:00')
    expect(screen.getByRole('timer')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Descanso' })).toHaveTextContent(
      'Sentadilla con barra · serie 2',
    )
  })

  it('goes back to the routines', async () => {
    mockApi({
      'GET /auth/me': { body: USER },
      'GET /routines': { body: [LEG_DAY] },
      'GET /progress/overview': { body: OVERVIEW },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))
    await user.click(screen.getByRole('button', { name: 'Volver' }))

    expect(screen.getByRole('heading', { name: 'Nuevo entreno' })).toBeInTheDocument()
  })

  it('still starts with the routine when the plan cannot be prepared', async () => {
    mockApi({
      'GET /auth/me': { body: { ...USER, goal: null } },
      'GET /routines': { body: [LEG_DAY] },
      'GET /progress/overview': { status: 500 },
      'GET /progress/goals': { body: GOAL_PLANS },
    })
    const { user } = renderRoute('/entrenar')

    await user.click(await screen.findByRole('button', { name: /Pierna/ }))

    expect(await screen.findByText(/No se pudo preparar el plan/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Elige tu objetivo/ })).toHaveAttribute('href', '/objetivo')

    await user.click(screen.getByRole('button', { name: 'Empezar con este plan' }))

    const weights = await screen.findAllByRole('textbox', { name: 'Peso (kg)' })
    expect(weights.map((input) => (input as HTMLInputElement).value)).toEqual(['60', '30'])
  })
})
