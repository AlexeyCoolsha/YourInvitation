import { useEffect } from 'react'
import { useInvitation } from '@your-invitation/template-sdk'
import styles from './InvitationPage.module.css'

export function InvitationPage() {
  const { data } = useInvitation()
  useEffect(() => { document.title = data.title }, [data.title])
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{data.title}</h1>
      <p className={styles.message}>{data.message}</p>
    </main>
  )
}
