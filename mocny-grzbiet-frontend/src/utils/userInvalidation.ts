import type { QueryClient } from '@tanstack/react-query'

/**
 * Everything that shows a user's role or account state: the users table AND the user's own card.
 * Promoting from the table refreshed only the table, so the card opened next kept the old role
 * for up to the query's staleTime.
 */
export function invalidateUserAccountChange(queryClient: QueryClient, userId: string): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-user', userId] }),
  ]).then(() => undefined)
}
