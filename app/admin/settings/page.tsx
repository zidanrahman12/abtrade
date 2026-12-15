'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, storage } from '@/lib/firebase'
import { useAdmin } from '@/hooks/use-admin'
import { useSiteSettings, DEFAULT_SITE_SETTINGS, type SiteSettings } from '@/hooks/use-site-settings'
import { AdminSidebar } from '@/components/admin-sidebar'
import { LoadingSpinner } from '@/components/loading-spinner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import toast from 'react-hot-toast'
import { ImagePlus, Save, ShieldCheck, Trash2 } from 'lucide-react'

type AdminRecord = { id: string; email?: string; role?: string }

async function fetchAdmins(): Promise<AdminRecord[]> {
  const snapshot = await getDocs(collection(db, 'admins'))
  return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))
}

export default function AdminSettingsPage() {
  const { isAdmin, isOwner, loading: adminLoading, user } = useAdmin()
  const router = useRouter()
  const { settings, loading: settingsLoading, refresh } = useSiteSettings()

  useEffect(() => {
    if (!adminLoading && !isAdmin) router.replace('/admin/login')
  }, [adminLoading, isAdmin, router])
  const { data: admins = [], mutate: refreshAdmins } = useSWR(
    isAdmin && isOwner ? 'admin-users' : null,
    fetchAdmins,
  )
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS)
  const [initialized, setInitialized] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [newUid, setNewUid] = useState('')
  const [newEmail, setNewEmail] = useState('')

  useEffect(() => {
    if (!initialized && !settingsLoading) {
      setForm(settings)
      setInitialized(true)
    }
  }, [initialized, settings, settingsLoading])

  const update = (key: keyof SiteSettings, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      await setDoc(doc(db, 'siteSettings', 'storefront'), {
        ...form,
        updatedAt: serverTimestamp(),
        updatedBy: user?.uid,
      }, { merge: true })
      await refresh()
      toast.success('Store settings saved')
    } catch {
      toast.error('Could not save settings. Check the published Firestore rules.')
    } finally {
      setSaving(false)
    }
  }

  const uploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Logo must be 5 MB or smaller')
      return
    }
    setUploading(true)
    try {
      const logoRef = ref(storage, `branding/logo-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`)
      await uploadBytes(logoRef, file, { contentType: file.type })
      const logoUrl = await getDownloadURL(logoRef)
      setForm((current) => ({ ...current, logoUrl }))
      toast.success('Logo uploaded. Save settings to publish it.')
    } catch {
      toast.error('Logo upload failed. Check the published Storage rules.')
    } finally {
      setUploading(false)
    }
  }

  const addAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const uid = newUid.trim()
    const email = newEmail.trim().toLowerCase()
    if (!uid || !email) return
    if (uid === user?.uid) {
      toast.error('You already have admin access')
      return
    }
    try {
      await setDoc(doc(db, 'admins', uid), { email, role: 'admin', createdAt: serverTimestamp() })
      setNewUid('')
      setNewEmail('')
      await refreshAdmins()
      toast.success('Admin access added')
    } catch {
      toast.error('Could not add admin. Only the owner can manage access; verify Firestore rules.')
    }
  }

  const removeAdmin = async (admin: AdminRecord) => {
    if (!window.confirm(`Remove admin access for ${admin.email || admin.id}?`)) return
    try {
      await deleteDoc(doc(db, 'admins', admin.id))
      await refreshAdmins()
      toast.success('Admin access removed')
    } catch {
      toast.error('Could not remove admin access')
    }
  }

  if (adminLoading || settingsLoading) {
    return <div className="flex min-h-screen items-center justify-center"><LoadingSpinner size="lg" /></div>
  }
  if (!isAdmin) return null

  const fields: { key: keyof SiteSettings; label: string; multiline?: boolean; type?: string }[] = [
    { key: 'storeName', label: 'Store name' },
    { key: 'tagline', label: 'Short tagline' },
    { key: 'heroTitle', label: 'Homepage headline' },
    { key: 'heroDescription', label: 'Homepage introduction', multiline: true },
    { key: 'ownerName', label: 'Contact person' },
    { key: 'phone', label: 'Contact phone', type: 'tel' },
    { key: 'email', label: 'Contact email', type: 'email' },
    { key: 'address', label: 'Business address', multiline: true },
  ]

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar />
      <main className="min-w-0 flex-1">
      <div className="mx-auto max-w-5xl p-4 sm:p-8">
        <div className="mb-8">
          <p className="text-sm font-medium text-primary">STORE CONTROL</p>
          <h1 className="mt-2 text-3xl font-bold text-foreground">Store settings</h1>
          <p className="mt-2 text-muted-foreground">Change your storefront identity and the details customers see. Updates are saved in Firebase.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
          <form onSubmit={saveSettings} className="flex flex-col gap-6 rounded-xl border border-border bg-card p-5 sm:p-7">
            <section className="flex flex-col gap-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Brand and homepage</h2>
                <p className="text-sm text-muted-foreground">Your logo, name, tagline and homepage message.</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-4">
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-md bg-muted">
                  {form.logoUrl ? <Image src={form.logoUrl} alt="Current store logo" width={180} height={80} unoptimized className="h-full w-full object-contain" /> : <ImagePlus className="size-8 text-muted-foreground" />}
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium text-foreground">Store logo</p>
                  <label className="inline-flex w-fit cursor-pointer items-center rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted">
                    {uploading ? 'Uploading…' : 'Choose image'}
                    <input className="sr-only" type="file" accept="image/*" onChange={uploadLogo} disabled={uploading} />
                  </label>
                  <span className="text-xs text-muted-foreground">Image file, up to 5 MB</span>
                </div>
              </div>
              {fields.slice(0, 4).map((field) => (
                <label key={field.key} className="flex flex-col gap-2 text-sm font-medium text-foreground">
                  {field.label}
                  {field.multiline ? <Textarea rows={3} value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} maxLength={500} /> : <Input value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} maxLength={120} />}
                </label>
              ))}
            </section>

            <section className="flex flex-col gap-4 border-t border-border pt-6">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Business contact</h2>
                <p className="text-sm text-muted-foreground">Used on the public website and contact section.</p>
              </div>
              {fields.slice(4).map((field) => (
                <label key={field.key} className="flex flex-col gap-2 text-sm font-medium text-foreground">
                  {field.label}
                  {field.multiline ? <Textarea rows={3} value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} maxLength={300} /> : <Input type={field.type} value={form[field.key]} onChange={(event) => update(field.key, event.target.value)} maxLength={160} />}
                </label>
              ))}
            </section>
            <div className="flex justify-end border-t border-border pt-5">
              <Button type="submit" disabled={saving || uploading}>
                {saving ? <LoadingSpinner size="sm" /> : <Save data-icon="inline-start" />}
                Save changes
              </Button>
            </div>
          </form>

          <aside className="flex flex-col gap-6">
            <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><ShieldCheck className="size-5" /></div>
                <div><h2 className="font-semibold text-foreground">Admin access</h2><p className="text-xs text-muted-foreground">{isOwner ? 'Owner controls' : 'Owner-managed'}</p></div>
              </div>
              {!isOwner ? <p className="text-sm leading-relaxed text-muted-foreground">You can manage the store, but only the account owner can add or remove administrators.</p> : <>
                <p className="mb-4 text-sm leading-relaxed text-muted-foreground">Add a registered Firebase user by UID. Find the UID under Firebase Console → Authentication. Only the owner can change this list.</p>
                <form onSubmit={addAdmin} className="flex flex-col gap-3">
                  <label className="flex flex-col gap-2 text-sm font-medium text-foreground">User UID<Input value={newUid} onChange={(event) => setNewUid(event.target.value)} required maxLength={128} autoComplete="off" /></label>
                  <label className="flex flex-col gap-2 text-sm font-medium text-foreground">Account email<Input type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} required maxLength={254} autoComplete="email" /></label>
                  <Button type="submit" variant="outline">Grant admin access</Button>
                </form>
                <div className="mt-5 flex flex-col gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Authorized users</p>
                  {admins.map((admin) => <div key={admin.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-foreground">{admin.email || admin.id}</span>
                    {admin.id !== user?.uid && <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${admin.email || admin.id}`} onClick={() => removeAdmin(admin)}><Trash2 className="size-4" /></Button>}
                  </div>)}
                </div>
              </>}
            </section>
            <section className="rounded-xl border border-border bg-muted/50 p-5 text-sm leading-relaxed text-muted-foreground">
              <h2 className="mb-2 font-semibold text-foreground">Firebase data</h2>
              <p>Products, categories, orders and customer records continue to use Firestore. This page stores public store details in <code className="rounded bg-background px-1 py-0.5 text-foreground">siteSettings/storefront</code>; the logo file is stored in Firebase Storage.</p>
            </section>
          </aside>
        </div>
      </div>
      </main>
    </div>
  )
}
