import { MutationCache } from '@tanstack/react-query'

/** Window event the toast provider listens for; the detail is the message to show. */
export const MUTATION_ERROR_EVENT = 'app:mutation-error'

/**
 * Safety net for a mutation that never defined an onError: without it the failure was silent (a photo
 * the server refused to delete left the dialog open and said nothing). A mutation WITH its own onError
 * is skipped, so a message is never shown twice; a background write that must stay quiet opts out
 * with an explicit empty onError. Same mechanism as climbing.
 *
 * An event rather than a direct call, because the QueryClient is built outside React and the toast
 * lives inside it.
 */
export function createMutationCache(): MutationCache {
  return new MutationCache({
    onError: (error, _variables, _onMutateResult, mutation) => {
      if (mutation.options.onError) return
      window.dispatchEvent(new CustomEvent<string>(MUTATION_ERROR_EVENT, {
        detail: error instanceof Error ? error.message : String(error),
      }))
    },
  })
}
