import { describe, it, expect } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query'
import { ToastProvider } from '../context/ToastContext'
import { createMutationCache } from './mutationErrors'

/* A mutation with no onError of its own failed in silence: deleting a photo the server refused left
   the dialog open and said nothing. The cache reports it, once, through the toast. */
function Harness({ ownHandler }: { ownHandler: boolean }) {
  const mutation = useMutation({
    mutationFn: () => Promise.reject(new Error('Nie udało się usunąć zdjęcia')),
    ...(ownHandler ? { onError: () => {} } : {}),
  })
  return <button onClick={() => mutation.mutate()}>go</button>
}

function renderWith(ownHandler: boolean) {
  const client = new QueryClient({ mutationCache: createMutationCache() })
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <Harness ownHandler={ownHandler} />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('createMutationCache', () => {
  it('shows the error of a mutation that does not handle it', async () => {
    renderWith(false)

    await act(async () => screen.getByText('go').click())

    expect(await screen.findByText('Nie udało się usunąć zdjęcia')).toBeInTheDocument()
  })

  it('leaves a mutation with its own onError alone, so the message is never doubled', async () => {
    renderWith(true)

    await act(async () => screen.getByText('go').click())

    expect(screen.queryByText('Nie udało się usunąć zdjęcia')).not.toBeInTheDocument()
  })
})
