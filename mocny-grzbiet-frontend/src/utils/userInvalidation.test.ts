import { describe, it, expect } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { invalidateUserAccountChange } from './userInvalidation'

describe('invalidateUserAccountChange', () => {
  it('marks the users table and that user card stale, and no other card', async () => {
    const client = new QueryClient()
    client.setQueryData(['admin-users', '', 0, 'createdAt', 'desc'], { content: [] })
    client.setQueryData(['admin-user', 'u1'], { role: 'USER' })
    client.setQueryData(['admin-user', 'u2'], { role: 'USER' })

    await invalidateUserAccountChange(client, 'u1')

    expect(client.getQueryState(['admin-users', '', 0, 'createdAt', 'desc'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['admin-user', 'u1'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['admin-user', 'u2'])?.isInvalidated).toBe(false)
  })
})
