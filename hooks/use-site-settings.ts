'use client'

import useSWR from 'swr'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

export type SiteSettings = {
  storeName: string
  tagline: string
  heroTitle: string
  heroDescription: string
  phone: string
  email: string
  ownerName: string
  address: string
  logoUrl: string
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  storeName: 'AB TRADE',
  tagline: 'All Kinds of Garments & Washing Accessories Seller & Suppliers',
  heroTitle: 'Quality Garments & Washing Accessories',
  heroDescription: 'Premium quality products for your business needs — delivered across Bangladesh.',
  phone: '01772-170145',
  email: 'islamalamin1989@gmail.com',
  ownerName: 'Md. Al-Amin',
  address: 'Ovijan-207, Auchpara College Road, Tongi, Gazipur-1230, Bangladesh',
  logoUrl: '',
}

async function fetchSiteSettings(): Promise<SiteSettings> {
  const snapshot = await getDoc(doc(db, 'siteSettings', 'storefront'))
  return { ...DEFAULT_SITE_SETTINGS, ...(snapshot.exists() ? snapshot.data() : {}) }
}

export function useSiteSettings() {
  const { data, error, isLoading, mutate } = useSWR('site-settings-storefront', fetchSiteSettings)
  return {
    settings: data ?? DEFAULT_SITE_SETTINGS,
    loading: isLoading,
    error,
    refresh: mutate,
  }
}
