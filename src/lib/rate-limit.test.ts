import { describe, expect, it } from 'vitest'
import { rateLimit } from './rate-limit'

describe('rateLimit', () => {
  const options = { limit: 2, windowMs: 1000 }

  it('blocks after the limit and allows again once the window passes', () => {
    expect(rateLimit('a', options, 0).allowed).toBe(true)
    expect(rateLimit('a', options, 100).allowed).toBe(true)

    const blocked = rateLimit('a', options, 200)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBe(1)

    expect(rateLimit('a', options, 1200).allowed).toBe(true)
  })

  it('tracks each key separately', () => {
    rateLimit('b', options, 0)
    rateLimit('b', options, 0)

    expect(rateLimit('c', options, 0).allowed).toBe(true)
  })
})
