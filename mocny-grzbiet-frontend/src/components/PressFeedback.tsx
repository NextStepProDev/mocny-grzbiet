import { useEffect } from 'react'
import { installPressFeedback } from '../utils/pressFeedback'

/** Mounts the app-wide press feel once (see utils/pressFeedback). Renders nothing. */
export function PressFeedback() {
  useEffect(() => installPressFeedback(document), [])
  return null
}
