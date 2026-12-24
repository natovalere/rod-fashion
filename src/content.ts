import { projectId, publicAnonKey } from '../utils/supabase/info'

// Modèles partagés entre les pages publiques et l'administration.
export type Entry = {
  id: string
  kind: 'product' | 'article'
  slug: string
  name: string
  description: string
  image_alt: string
  image_path: string
  image_url?: string
  category: string
  price: number | null
  is_new: boolean
  visible: boolean
  illustrative: boolean
  seo_title: string
  seo_description: string
  created_at?: string
  updated_at?: string
}

export type Settings = {
  seo_title: string; seo_description: string; keywords: string; about: string
  hours: string; address: string; instagram: string; tiktok: string; facebook: string
  studio_image_path?: string | null; studio_image_alt?: string; studio_image_url?: string; updated_at?: string
}
export type Content = { entries: Entry[]; settings: Settings; problem?: string; preview?: boolean }
export const defaults: Settings = {
  seo_title: 'ROD Fashion | Couture sur mesure et mode africaine à Lomé',
  seo_description: 'À Lomé, ROD Fashion confectionne des tenues sur mesure pour femmes et hommes. Découvrez nos créations en wax et bogolan et commandez sur WhatsApp.',
  keywords: '', about: 'Atelier de couture sur mesure à Lomé, ROD Fashion crée des tenues pour femmes et hommes, entre savoir-faire local et mode africaine contemporaine.',
  hours: 'Mardi – samedi, 7h – 19h', address: '', instagram: 'https://www.instagram.com/fashionbyrod', tiktok: '', facebook: 'https://web.facebook.com/kiki.rodriguuez',
}

// Constantes et fonctions pour construire les liens du site et des médias.
export const supabaseUrl = `https://${projectId}.supabase.co`
export const anonKey = publicAnonKey
export const phone = '22891398309'
export const heroImage = '/images/couture-wax-bogolan-lome.webp'
export const storagePath = (path: string) => path.startsWith('catalog/') || path.startsWith('studio/')
export const fileURL = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}${path}`
export const imgURL = (entry: Entry) => entry.image_url || fileURL(storagePath(entry.image_path) ? `/media/${entry.image_path.slice(8)}` : entry.image_path)
export const routeFor = (entry: Entry) => `/${entry.kind === 'product' ? 'collections' : 'journal'}/${entry.slug}`
export const categories = { femmes: 'Tenues Femmes', hommes: 'Tenues Hommes', ceremonies: 'Cérémonies & Mariages', journal: 'Le Journal' }
export const priceLabel = (price: number | null) => price == null || price <= 0
  ? 'Prix sur demande'
  : `${new Intl.NumberFormat('fr-FR').format(price).replace(/[\u00a0\u202f]/g, ' ')} FCFA`
export const whatsapp = (entry?: Entry) => `https://wa.me/${phone}?text=${encodeURIComponent(entry
  ? `Bonjour ROD Fashion, je souhaite commander : ${entry.name}, ${priceLabel(entry.price)}.`
  : 'Bonjour ROD Fashion, je souhaite avoir des renseignements.')}`

async function readPublic<T>(table: string, query: string) {
  const req = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }, signal: AbortSignal.timeout(7000) })
  if (!req.ok) throw new Error(`Supabase (${req.status})`)
  return req.json() as Promise<T>
}

// Fournit le contenu de démonstration depuis les données locales en développement.
export async function previewContent(): Promise<Content> {
  if (import.meta.env.DEV) {
    const { default: sql } = await import('../supabase/seed.sql?raw')
    const entries = JSON.parse(sql.split('$catalogue$')[1]) as Entry[]
    return { entries: entries.map(e => ({ ...e, id: e.slug, visible: true, illustrative: true, seo_title: '', seo_description: '' })), settings: defaults, preview: true }
  }
  return { entries: [], settings: defaults }
}

// Récupère les contenus publics et, en mode aperçu, les liens temporaires des photos privées.
export async function getPublic(preview = false): Promise<Content> {
  try {
    const [entries, settings] = await Promise.all([
      readPublic<Entry[]>('rod_catalog', 'select=*&visible=eq.true&order=created_at.asc,slug.asc'),
      readPublic<Settings[]>('rod_settings', 'select=*&id=eq.true'),
    ])
    const merged: Settings = { ...defaults, ...Object.fromEntries(Object.entries(settings[0] || {}).filter(([, value]) => value !== '')) }
    if (/^Lundi\s*[–-]\s*samedi\s*,\s*8h\s*[–-]\s*18h$/i.test(merged.hours.trim())) {
      merged.hours = defaults.hours
    }
    if (preview) {
      const media = entries.filter(e => storagePath(e.image_path))
      const studio = merged.studio_image_path && storagePath(merged.studio_image_path) ? merged.studio_image_path : ''
      const paths = [...new Set([...media.map(item => item.image_path), ...(studio ? [studio] : [])])]
      if (paths.length) {
        const response = await fetch(`${supabaseUrl}/storage/v1/object/sign/rod-photos`, {
          method: 'POST', headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ paths, expiresIn: 3600 }), signal: AbortSignal.timeout(7000),
        }).catch(() => null)
        if (response?.ok) {
          const signed: { path: string; signedURL?: string }[] = await response.json()
          for (const { path, signedURL } of signed) {
            if (!signedURL) continue
            for (const entry of media.filter(item => item.image_path === path)) entry.image_url = `${supabaseUrl}/storage/v1${signedURL}`
            if (path === studio) merged.studio_image_url = `${supabaseUrl}/storage/v1${signedURL}`
          }
        }
      }
    }
    return { entries, settings: merged }
  } catch {
    if (preview && import.meta.env.DEV) return previewContent()
    return { entries: [], settings: defaults, problem: 'Le catalogue est momentanément indisponible. Contactez-nous sur WhatsApp pour découvrir les modèles.' }
  }
}

// N'accepte que les liens HTTPS appartenant au réseau social attendu (sous-domaines inclus).
export function social(value: string, host: string) {
  try {
    const url = new URL(value)
    const name = url.hostname.toLowerCase()
    const domain = host.toLowerCase()
    const allowed = name === domain || name === `www.${domain}` || name.endsWith(`.${domain}`)
    return url.protocol === 'https:' && allowed ? url.href : ''
  } catch { return '' }
}
