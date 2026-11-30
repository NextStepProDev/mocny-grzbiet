import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api/admin'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useToast } from '../../context/ToastContext'

export interface DeletableAccount {
  id: string
  firstName: string
  lastName: string
  email: string
}

/**
 * The one "delete account" confirmation, used from the users list and from a user's profile. Two
 * copies would mean two places to keep the notify switch, the warning text and the cache refresh in
 * step. Render it only while there is an account to delete: mounting fresh resets the notify switch
 * to "on" for every new person.
 */
export function DeleteAccountDialog({ account, onClose, onDeleted }: {
  account: DeletableAccount
  onClose: () => void
  onDeleted: () => void
}) {
  const { t } = useTranslation('admin')
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [notify, setNotify] = useState(true)

  const deleteMutation = useMutation({
    mutationFn: () => adminApi.deleteUser(account.id, notify),
    onSuccess: () => {
      showToast(t('users.deleteSuccess'))
      // Leave first, so the cached profile is dropped only once no open screen is showing it: a page
      // still reading ['admin-user', id] has nothing to show for a person who no longer exists.
      onDeleted()
      queryClient.removeQueries({ queryKey: ['admin-user', account.id] })
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'athletes'] })
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const name = `${account.firstName} ${account.lastName}`

  return (
    <ConfirmDialog
      isOpen
      onClose={onClose}
      onConfirm={() => deleteMutation.mutate()}
      title={t('users.deleteTitle')}
      message={t('users.deleteMessage', { name, email: account.email })}
      confirmLabel={t('users.deleteConfirm')}
      danger
      loading={deleteMutation.isPending}
    >
      <label className="flex items-start gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={notify}
          onChange={e => setNotify(e.target.checked)}
          className="mt-0.5 w-4 h-4 shrink-0 accent-white"
        />
        <span className="text-sm text-surface-400">{t('users.deleteNotify')}</span>
      </label>
    </ConfirmDialog>
  )
}
