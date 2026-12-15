'use client'

import { useAuth } from './use-auth'
import { useState, useEffect } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

export function useAdmin() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isOwner, setIsOwner] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      setIsAdmin(false)
      setIsOwner(false)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)

    getDoc(doc(db, 'admins', user.uid))
      .then((adminDoc) => {
        if (!active) return
        const role = adminDoc.exists() ? adminDoc.data().role : null
        setIsOwner(role === 'owner')
        setIsAdmin(role === 'owner' || role === 'admin')
      })
      .catch(() => {
        if (!active) return
        setIsAdmin(false)
        setIsOwner(false)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, authLoading])

  return { isAdmin, isOwner, loading, user }
}
