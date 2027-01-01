import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flashMovementArrivalCue } from './analyzeMovementArrivalCue'

describe('flashMovementArrivalCue', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('applies arrival class then removes it after the timeout', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    flashMovementArrivalCue(el)
    expect(el.classList.contains('pqat-movementArrivalCue')).toBe(true)
    vi.advanceTimersByTime(2100)
    expect(el.classList.contains('pqat-movementArrivalCue')).toBe(false)
    el.remove()
  })

  it('no-ops on null', () => {
    expect(() => flashMovementArrivalCue(null)).not.toThrow()
  })
})
