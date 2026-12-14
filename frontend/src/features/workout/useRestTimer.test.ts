import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { READY_SECONDS, useRestTimer } from './useRestTimer'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useRestTimer', () => {
  it('says "go" for a moment when the rest runs out by itself', () => {
    const { result } = renderHook(() => useRestTimer())

    act(() => result.current.start(10))
    act(() => vi.advanceTimersByTime(10_000))

    expect(result.current.isRunning).toBe(false)
    expect(result.current.ready).toBe(true)

    act(() => vi.advanceTimersByTime(READY_SECONDS * 1000))

    expect(result.current.ready).toBe(false)
  })

  it('goes straight away when the rest is cut short', () => {
    const { result } = renderHook(() => useRestTimer())

    act(() => result.current.start(10))
    act(() => result.current.stop())

    expect(result.current.isRunning).toBe(false)
    expect(result.current.ready).toBe(false)
  })

  it('counts the time already rested when the total changes', () => {
    const { result } = renderHook(() => useRestTimer())

    act(() => result.current.start(90))
    act(() => vi.advanceTimersByTime(20_000))
    act(() => result.current.setTotal(120))

    expect(result.current.remaining).toBe(100)
    expect(result.current.duration).toBe(120)
  })

  it('goes on with the same rest when a longer one is chosen after it ran out', () => {
    const { result } = renderHook(() => useRestTimer())

    act(() => result.current.start(60))
    act(() => vi.advanceTimersByTime(70_000))
    act(() => result.current.setTotal(60))
    expect(result.current.isRunning).toBe(false)

    act(() => result.current.setTotal(180))
    expect(result.current.isRunning).toBe(true)
    expect(result.current.remaining).toBe(110)
  })
})
