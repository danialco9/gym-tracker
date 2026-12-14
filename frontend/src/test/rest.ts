import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Answers the question that follows the first working set of a workout, "1:30" for example. */
export async function chooseRest(user: UserEvent, time: string) {
  await user.click(await screen.findByRole('button', { name: `${time} minutos` }))
}
