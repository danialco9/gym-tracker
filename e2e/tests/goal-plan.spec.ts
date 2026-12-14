import { expect, test } from './fixtures'

test("picks a goal, follows today's plan for a routine and starts a streak", async ({ page }) => {
  // The routine is the setup, not the flow under test, so it is created through the API.
  const exercises: { id: number; slug: string }[] = await (await page.request.get('/api/exercises')).json()
  const squat = exercises.find((exercise) => exercise.slug === 'back-squat')
  expect(squat, 'the catalog has the back squat').toBeDefined()
  const routine = await page.request.post('/api/routines', {
    data: {
      name: 'Pierna',
      exercises: [
        {
          exercise_id: squat!.id,
          sets: [
            { target_reps: 8, target_weight_kg: 60 },
            { target_reps: 8, target_weight_kg: 60 },
          ],
        },
      ],
    },
  })
  expect(routine.ok()).toBe(true)

  // No workouts yet, so no streak.
  await page.goto('/')
  await expect(page.getByText('Entrena hoy para empezar una racha')).toBeVisible()
  await page.getByRole('link', { name: /Elige tu objetivo/ }).click()

  await page.getByRole('button', { name: /Ganar músculo/ }).click()
  await expect(page.getByText('RIR 1–2')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar objetivo' }).click()
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Elige tu objetivo/ })).toHaveCount(0)

  // A routine opens today's plan first, tuned to the goal just chosen.
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Entrenar' }).click()
  await page.getByRole('button', { name: /Pierna/ }).click()
  await expect(page.getByRole('heading', { name: 'Pierna' })).toBeVisible()
  await expect(page.getByText('Ganar músculo · RIR 1–2 · descanso 2–3 min')).toBeVisible()
  const plan = page.getByRole('list', { name: 'Ejercicios de hoy' })
  await expect(plan.getByText('Sentadilla con barra')).toBeVisible()
  await expect(plan.getByText('2 × 8 · 60 kg')).toBeVisible()

  await page.getByRole('button', { name: 'Empezar con este plan' }).click()

  // A squat starts with its warm-ups, ramping up to the working weight, with a short rest after each.
  const rest = page.getByRole('region', { name: 'Descanso' })
  for (const warmup of ['25', '35', '47,5']) {
    await expect(page.getByRole('textbox', { name: 'Peso (kg)', exact: true })).toHaveValue(warmup)
    await page.getByRole('button', { name: 'Hecho, calentamiento' }).click()
    await expect(rest.getByRole('timer')).toHaveText(/Descanso (1:00|0:59|0:58)$/)
    await rest.getByRole('button', { name: 'Saltar descanso' }).click()
  }

  // The routine's targets prefill the working sets; after the first one the app asks how long to rest,
  // with the goal's rest marked.
  await expect(page.getByRole('textbox', { name: 'Peso (kg)', exact: true })).toHaveValue('60')
  await page.getByRole('button', { name: 'Hecho, serie 1' }).click()
  const question = page.getByRole('dialog', { name: '¿Cuánto quieres descansar?' })
  await expect(question.getByRole('button', { pressed: true })).toHaveText('2:00')
  await question.getByRole('button', { name: '3:00 minutos' }).click()
  await expect(question).toBeHidden()
  await expect(rest.getByRole('timer')).toHaveText(/Descanso (3:00|2:5\d)$/)
  await rest.getByRole('button', { name: 'Saltar descanso' }).click()
  await expect(rest).toBeHidden()

  // No rest after the last set of the workout: it is time to save.
  await page.getByRole('button', { name: 'Hecho, serie 2' }).click()
  await expect(page.getByRole('region', { name: 'Descanso' })).toBeHidden()
  await page.getByRole('button', { name: 'Terminar y guardar' }).click()

  // Back home, the workout starts the streak.
  await expect(page.getByText('Entreno guardado')).toBeVisible()
  await expect(page.getByText('1 día de racha')).toBeVisible()
})
