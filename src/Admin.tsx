import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { anonKey, categories, defaults, fileURL, storagePath, supabaseUrl, type Entry, type Settings } from './content'

const client = createClient(supabaseUrl, anonKey, { auth: { detectSessionInUrl: false } })
// Identifiants pré-remplis de l’administrateur, modifiables avant de valider
// (variable d’environnement VITE_ADMIN_EMAIL / VITE_ADMIN_PASSWORD prioritaire).
const adminEmail = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) || 'rodfashioncam@gmail.com'
const adminPassword = (import.meta.env.VITE_ADMIN_PASSWORD as string | undefined) || 'rodFashion2027@'
const input = 'min-h-11 w-full rounded-sm border border-[#b9aa9d] bg-white px-3 py-2 text-base text-ink'
const primary = 'inline-flex min-h-11 items-center justify-center rounded-sm bg-wine px-4 py-2 text-sm font-bold text-white hover:bg-[#460d10] disabled:cursor-not-allowed disabled:bg-[#766461]'
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-sm border border-[#b9aa9d] bg-white px-4 py-2 text-sm font-bold text-wine hover:border-wine disabled:cursor-not-allowed disabled:text-taupe'
const field = 'grid gap-1.5 text-sm font-bold text-ink'
const strip = ['id', 'created_at', 'updated_at', 'image_url'] as const
// Prépare les URL à partir des titres et les valeurs initiales des formulaires.
const toSlug = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 95).replace(/-$/, '')
const initial = (kind: Entry['kind']): Entry => ({
  id: '', kind, slug: '', name: '', description: '', image_alt: '', image_path: '', category: kind === 'product' ? 'femmes' : 'journal',
  price: null, is_new: false, visible: false, illustrative: false, seo_title: '', seo_description: '',
})
const blankSettings = Object.fromEntries(Object.keys(defaults).map(k => [k, ''])) as Settings

// Vérifie et redimensionne une image avant de la convertir en WebP.
async function compress(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Choisissez un fichier image.')
  if (file.size > 35_000_000) throw new Error('L’image doit peser moins de 35 Mo.')
  const picture = await createImageBitmap(file).catch(() => { throw new Error('Ce format n’a pas pu être lu. Essayez une photo JPEG, PNG ou WebP.') })
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1440 / Math.max(picture.width, picture.height))
    canvas.width = Math.max(1, Math.round(picture.width * scale))
    canvas.height = Math.max(1, Math.round(picture.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Impossible de préparer cette photo.')
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob?.type === 'image/webp' && blob.size <= 2_000_000) resolve(blob)
      else reject(new Error('Impossible de compresser la photo en WebP.'))
    }, 'image/webp', .8))
  } finally { picture.close() }
}

// Envoie l'image compressée et transmet la progression au formulaire.
function upload(path: string, blob: Blob, token: string, setProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${supabaseUrl}/storage/v1/object/rod-photos/${path}`)
    request.setRequestHeader('Authorization', `Bearer ${token}`)
    request.setRequestHeader('apikey', anonKey)
    request.setRequestHeader('Content-Type', 'image/webp')
    request.timeout = 120000
    request.upload.onprogress = e => { if (e.lengthComputable) setProgress(Math.round(e.loaded / e.total * 100)) }
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(`Envoi refusé (${request.status}).`))
    request.onerror = request.ontimeout = () => reject(new Error('L’envoi a été interrompu. Vérifiez votre connexion et réessayez.'))
    request.send(blob)
  })
}

// Textes d'aide affichés sous les champs d'édition.
const altHelp = 'Décrivez la photo pour les lecteurs d’écran et les moteurs de recherche.'

// Champs et notifications partagés par les différents formulaires.
function TextField({ name, value, update, max, area = false, required = false, placeholder, help, id }: { name: string; value: string; update: (v: string) => void; max?: number; area?: boolean; required?: boolean; placeholder?: string; help?: string; id?: string }) {
  const described = id && help ? `${id}-help` : undefined
  return <label className={field}>{name}{area
    ? <textarea id={id} aria-describedby={described} className={`${input} min-h-24`} value={value} onChange={e => update(e.target.value)} required={required} maxLength={max} placeholder={placeholder} />
    : <input id={id} aria-describedby={described} className={input} value={value} onChange={e => update(e.target.value)} required={required} maxLength={max} placeholder={placeholder} />}{help && <span id={described} className="text-xs font-normal text-taupe">{help}</span>}</label>
}
function Notice({ error, message }: { error?: string; message?: string }) {
  return error ? <p className="my-3 rounded-sm border border-wine bg-[#f9e8e7] p-3 text-sm font-semibold text-wine" role="alert">{error}</p>
    : <p role="status" className={message ? 'my-3 rounded-sm bg-[#e8f3ea] p-3 text-sm font-semibold text-[#254c38]' : 'sr-only'}>{message}</p>
}
function Editor({ entry, busy, onSave, onCancel }: { entry: Entry; busy: boolean; onSave: (entry: Entry, picture?: File) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(entry)
  const [picture, setPicture] = useState<File>()
  const [preview, setPreview] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const product = entry.kind === 'product'
  const patch = <K extends keyof Entry>(key: K, value: Entry[K]) => setDraft(d => ({ ...d, [key]: value }))
  useEffect(() => { form.current?.querySelector('input')?.focus() }, [])
  // Crée un aperçu local de la photo et libère son URL quand elle change.
  useEffect(() => {
    if (!picture) { setPreview(''); return }
    const url = URL.createObjectURL(picture)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [picture])
  const src = preview || entry.image_url || (entry.image_path.startsWith('/') ? fileURL(entry.image_path) : '')
  return <form ref={form} onSubmit={e => { e.preventDefault(); onSave(draft, picture) }} className="my-5 rounded-sm border border-[#ddd0c5] bg-white p-4 sm:p-6">
    <h2 className="font-display text-2xl font-semibold">{entry.id ? 'Modifier' : 'Ajouter'} {product ? 'un modèle' : 'un article'}</h2>
    <fieldset disabled={busy} className="mt-5 grid gap-4">
      <TextField name={product ? 'Nom du modèle' : 'Titre de l’article'} value={draft.name} update={v => patch('name', v)} required max={150} />
      {!draft.id && <TextField name="URL (facultatif, générée à partir du titre)" value={draft.slug} update={v => patch('slug', v)} max={95} placeholder={toSlug(draft.name)} />}
      {draft.id && <p className="break-all text-sm text-taupe">URL : /{product ? 'collections' : 'journal'}/{draft.slug}</p>}
      {product && <div className="grid gap-4 sm:grid-cols-2">
        <label className={field}>Prix en FCFA (facultatif)<input className={input} type="number" required={draft.price != null} min={1} max={2147483647} step={1} inputMode="numeric" placeholder="Laisser vide = prix sur demande" value={draft.price ?? ''} onChange={e => patch('price', e.target.value === '' ? null : Number(e.target.value))} /></label>
        <label className={field}>Catégorie<select className={input} value={draft.category} onChange={e => patch('category', e.target.value)}>{(['femmes', 'hommes', 'ceremonies'] as const).map(key => <option key={key} value={key}>{categories[key]}</option>)}</select></label>
      </div>}
      <TextField name={product ? 'Description du modèle' : 'Contenu de l’article (séparez les paragraphes par une ligne vide)'} value={draft.description} update={v => patch('description', v)} area required max={12000} />
      {src && <img src={src} alt={draft.image_alt || 'Aperçu de la photo'} className="h-36 max-w-full rounded-sm bg-paper object-contain" />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>Choisir dans la galerie<input aria-describedby="photo-help" className={`${input} file:mr-2 file:font-bold`} type="file" accept="image/*" onChange={e => { const file = e.target.files?.[0]; if (file) setPicture(file) }} /></label>
        <label className={field}>Prendre une photo<input aria-describedby="photo-help" className={`${input} file:mr-2 file:font-bold`} type="file" accept="image/*" capture="environment" onChange={e => { const file = e.target.files?.[0]; if (file) setPicture(file) }} /></label>
      </div>
      <p id="photo-help" className="break-words text-sm text-taupe">{picture ? `Photo sélectionnée : ${picture.name}` : 'La photo est compressée en WebP avant l’envoi.'}</p>
      <TextField name="Texte alternatif de la photo (balise ALT)" value={draft.image_alt} update={v => patch('image_alt', v)} required max={250} help={altHelp} />
      {([
        ['visible', 'Publier sur le site'],
        ...(product ? [['is_new', 'Nouveauté'], ['illustrative', 'Modèle d’inspiration / prix indicatif']] : []),
      ] as [keyof Pick<Entry, 'visible' | 'is_new' | 'illustrative'>, string][]).map(([key, label]) =>
        <label key={key} className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input className="size-5 accent-wine" type="checkbox" checked={draft[key]} onChange={e => patch(key, e.target.checked)} />{label}</label>)}
      <div className="flex flex-wrap gap-3"><button className={primary} type="submit">Enregistrer</button><button type="button" className={secondary} onClick={onCancel}>Annuler</button></div>
    </fieldset>
  </form>
}

// Libellés et limites des champs enregistrés dans les paramètres du site.
const fields: [keyof Settings, string, number, boolean?][] = [
  ['seo_title', 'Titre SEO du site', 100], ['seo_description', 'Meta description du site', 250, true],
  ['keywords', 'Mots-clés éditoriaux (usage interne)', 500, true], ['about', 'Présentation de l’entreprise', 600, true],
  ['hours', 'Horaires de l’atelier', 150], ['address', 'Adresse officielle à Lomé (facultatif)', 200],
  ['instagram', 'URL Instagram officielle', 350], ['facebook', 'URL Facebook officielle', 350], ['tiktok', 'URL TikTok officielle', 350],
]
// Sections de la rubrique SEO & entreprise, avec une phrase d'aide par rubrique.
const defaultText = (key: keyof Settings) => String((defaults as Record<string, string | undefined>)[key as string] ?? '')
const sections: { title: string; help: string; keys: (typeof fields)[number][0][] }[] = [
  { title: 'Référencement du site', help: 'Ces informations apparaissent dans les résultats des moteurs de recherche et lors du partage de vos liens.', keys: ['seo_title', 'seo_description', 'keywords'] },
  { title: 'Informations de l’entreprise', help: 'Présentées dans le pied de page et dans la zone de contact du site.', keys: ['about', 'hours', 'address', 'instagram', 'facebook', 'tiktok'] },
]
// Photo affichée à côté des informations de l'entreprise (rubrique SEO & entreprise).
function StudioPhoto({ settings, picture, onPick, onRemove, busy }: { settings: Settings; picture?: File; onPick: (file?: File) => void; onRemove: () => void; busy: boolean }) {
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!picture) { setPreview(''); return }
    const url = URL.createObjectURL(picture)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [picture])
  const src = preview || settings.studio_image_url || (settings.studio_image_path?.startsWith('/') ? fileURL(settings.studio_image_path) : '')
  const hasPhoto = Boolean(picture || settings.studio_image_path || settings.studio_image_url)
  return <fieldset disabled={busy} className="grid gap-3 rounded-sm border border-[#e6ddd4] p-3 sm:p-4">
    <legend className="px-1 text-sm font-bold text-wine">Photo de l’entreprise</legend>
    <p className="text-xs text-taupe">Cette photo est affichée à côté des informations de l’atelier. Elle est compressée en WebP avant l’envoi.</p>
    {src && <img src={src} alt={settings.studio_image_alt || 'Aperçu de la photo de l’entreprise'} className="h-40 max-w-full rounded-sm bg-paper object-contain" />}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={field}>Choisir dans la galerie<input aria-describedby="studio-photo-help" className={`${input} file:mr-2 file:font-bold`} type="file" accept="image/*" onChange={e => { const file = e.target.files?.[0]; if (file) onPick(file) }} /></label>
      <label className={field}>Prendre une photo<input aria-describedby="studio-photo-help" className={`${input} file:mr-2 file:font-bold`} type="file" accept="image/*" capture="environment" onChange={e => { const file = e.target.files?.[0]; if (file) onPick(file) }} /></label>
    </div>
    <p id="studio-photo-help" className="break-words text-sm text-taupe">{picture ? `Photo sélectionnée : ${picture.name} (cliquez sur « Enregistrer les paramètres » pour l’envoyer).` : hasPhoto ? 'Photo actuelle de l’entreprise.' : 'Aucune photo pour le moment.'}</p>
    {hasPhoto && settings.studio_image_path && <button type="button" className={`${secondary} justify-self-start`} onClick={onRemove}>Retirer la photo</button>}
  </fieldset>
}
export default function Admin() {
  const [session, setSession] = useState<Session | null>(null)
  const [allowed, setAllowed] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [tab, setTab] = useState<'product' | 'article' | 'seo'>('product')
  const [rows, setRows] = useState<Entry[]>([])
  const [settings, setSettings] = useState(blankSettings)
  const [studioPhoto, setStudioPhoto] = useState<string>('')
  const [studioFile, setStudioFile] = useState<File>()
  const [removeStudio, setRemoveStudio] = useState(false)
  const [studioUrl, setStudioUrl] = useState('')
  const [draft, setDraft] = useState<Entry>()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [progress, setProgress] = useState(0)
  const launcher = useRef<HTMLButtonElement | null>(null)
  function closeEditor() {
    setDraft(undefined)
    requestAnimationFrame(() => {
      if (launcher.current?.isConnected) launcher.current.focus()
      else document.getElementById('admin-add')?.focus()
    })
  }

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, userSession) => setSession(userSession))
    return () => data.subscription.unsubscribe()
  }, [])
  const userId = session?.user.id
  useEffect(() => {
    let live = true
    if (!userId) { setAllowed(false); setWaiting(false); setRows([]); setDraft(undefined); return }
    setWaiting(true)
    client.rpc('rod_is_admin').then(({ data, error: failure }) => {
      if (!live) return
      setAllowed(data === true)
      setWaiting(false)
      if (failure) setError('L’administration n’est pas encore configurée dans Supabase.')
      else if (data !== true) setError('Ce compte n’est pas autorisé à administrer le site.')
      else setError('')
    })
    return () => { live = false }
  }, [userId])

  async function load() {
    // Charge le catalogue et les paramètres en parallèle.
    const [list, config] = await Promise.all([
      client.from('rod_catalog').select('*').order('created_at', { ascending: false }),
      client.from('rod_settings').select('*').eq('id', true).single(),
    ])
    if (list.error || config.error) { setError('Impossible de charger les contenus. Réessayez.'); return }
    setRows(list.data)
    const row = config.data as Record<string, unknown>
    setSettings({ ...blankSettings, ...Object.fromEntries(fields.map(([key]) => [key, String(row[key] ?? '')])), studio_image_path: (row.studio_image_path as string | null) ?? null, studio_image_alt: String(row.studio_image_alt ?? '') })
    const path = (row.studio_image_path as string | null) || ''
    setStudioPhoto(path); setRemoveStudio(false); setStudioFile(undefined)
    // Les images privées nécessitent une URL temporaire pour être affichées dans l'éditeur.
    if (storagePath(path)) {
      const { data } = await client.storage.from('rod-photos').createSignedUrl(path, 900)
      setStudioUrl(data?.signedUrl || '')
    } else setStudioUrl('')
  }
  useEffect(() => { if (allowed) void load() }, [allowed])

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const email = String(data.get('email') || '').trim() || adminEmail
    const password = String(data.get('password') || '') || adminPassword
    setBusy(true); setError('')
    try {
      const { error: failure } = await client.auth.signInWithPassword({ email, password })
      if (failure) setError('Connexion impossible. Vérifiez vos identifiants et votre connexion.')
    } finally { setBusy(false) }
  }

  async function save(entry: Entry, picture?: File) {
    const slug = entry.id ? entry.slug : toSlug(entry.slug || entry.name)
    if (!session || !allowed) return
    if (!slug || !entry.name.trim() || !entry.description.trim() || !entry.image_alt.trim()) { setError('Renseignez le titre, la description, l’URL et le texte alternatif.'); return }
    if (!picture && !entry.image_path) { setError('Ajoutez une photo avant d’enregistrer.'); return }
    setBusy(true); setError(''); setStatus('')
    let uploaded = ''
    let saved = false
    try {
      // L'image est envoyée avant l'enregistrement; en cas d'échec, le fichier orphelin est supprimé.
      if (picture) {
        setStage('Compression de la photo…')
        const compressed = await compress(picture)
        const path = `catalog/${slug}-${crypto.randomUUID()}.webp`
        const { data } = await client.auth.getSession()
        if (!data.session) throw new Error('Session expirée. Reconnectez-vous.')
        setProgress(0); setStage('Envoi de la photo')
        await upload(path, compressed, data.session.access_token, setProgress)
        uploaded = path
      }
      setStage('Enregistrement…')
      const record = { ...entry, slug, name: entry.name.trim(), description: entry.description.trim(), image_alt: entry.image_alt.trim(), image_path: uploaded || entry.image_path }
      const payload = Object.fromEntries(Object.entries(record).filter(([key]) => !(strip as readonly string[]).includes(key)))
      const result = entry.id
        ? await client.from('rod_catalog').update(payload).eq('id', entry.id).select('id').single()
        : await client.from('rod_catalog').insert(payload).select('id').single()
      if (result.error) throw new Error(result.error.code === '23505' ? 'Cette URL existe déjà. Choisissez une autre URL.' : 'Enregistrement impossible. Vérifiez les champs et réessayez.')
      saved = true
      if (uploaded && storagePath(entry.image_path)) await client.storage.from('rod-photos').remove([entry.image_path])
      closeEditor()
      setStatus(entry.visible ? 'Contenu enregistré et publié.' : 'Brouillon enregistré.')
      await load()
    } catch (failure) {
      if (uploaded && !saved) await client.storage.from('rod-photos').remove([uploaded])
      setError(failure instanceof Error ? failure.message : 'Enregistrement impossible.')
    } finally { setBusy(false); setStage('') }
  }
  async function modify(entry: Entry, remove: boolean) {
    // Demande une confirmation avant une suppression définitive.
    if (remove && !window.confirm(`Supprimer définitivement « ${entry.name} » ?`)) return
    setBusy(true); setError(''); setStatus('')
    try {
      const result = remove ? await client.from('rod_catalog').delete().eq('id', entry.id).select('id').single()
        : await client.from('rod_catalog').update({ visible: !entry.visible }).eq('id', entry.id).select('id').single()
      if (result.error) throw new Error()
      if (remove && storagePath(entry.image_path)) await client.storage.from('rod-photos').remove([entry.image_path])
      setStatus(remove ? 'Contenu supprimé.' : entry.visible ? 'Contenu masqué.' : 'Contenu publié.')
      await load()
      if (remove) requestAnimationFrame(() => document.getElementById('admin-add')?.focus())
    } catch { setError('Action impossible. Réessayez.') }
    finally { setBusy(false) }
  }
  async function edit(row: Entry, button: HTMLButtonElement) {
    launcher.current = button
    setError(''); setStatus('')
    // Les images privées nécessitent une URL temporaire pour être affichées dans l'éditeur.
    if (storagePath(row.image_path)) {
      const { data } = await client.storage.from('rod-photos').createSignedUrl(row.image_path, 900)
      setDraft({ ...row, image_url: data?.signedUrl })
    } else setDraft(row)
  }
  async function saveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(''); setStatus('')
    let uploaded = ''
    let saved = false
    try {
      // La nouvelle photo de l'entreprise est envoyée avant l'enregistrement des paramètres.
      if (studioFile) {
        setStage('Compression de la photo…')
        const compressed = await compress(studioFile)
        const path = `studio/entreprise-${crypto.randomUUID()}.webp`
        const { data } = await client.auth.getSession()
        if (!data.session) throw new Error('Session expirée. Reconnectez-vous.')
        setProgress(0); setStage('Envoi de la photo')
        await upload(path, compressed, data.session.access_token, setProgress)
        uploaded = path
      }
      setStage('Enregistrement…')
      const payload = {
        ...Object.fromEntries(fields.map(([key]) => [key, settings[key] || ''])),
        studio_image_alt: (settings.studio_image_alt || '').trim(),
        studio_image_path: uploaded || (removeStudio ? null : studioPhoto || null),
      }
      const { error: failure } = await client.from('rod_settings').update(payload).eq('id', true).select('id').single()
      if (failure) throw new Error('Impossible d’enregistrer les paramètres.')
      saved = true
      if ((uploaded || removeStudio) && storagePath(studioPhoto)) await client.storage.from('rod-photos').remove([studioPhoto])
      setStatus(uploaded ? 'Paramètres et photo de l’entreprise enregistrés.' : 'Paramètres du site enregistrés.')
      await load()
    } catch (failure) {
      if (uploaded && !saved) await client.storage.from('rod-photos').remove([uploaded])
      setError(failure instanceof Error ? failure.message : 'Impossible d’enregistrer les paramètres.')
    } finally { setBusy(false); setStage('') }
  }
  const shell = (children: ReactNode) => <main className="mx-auto max-w-4xl px-5 py-8 sm:py-13">
    <a href={fileURL('/')} className="inline-flex min-h-11 items-center text-sm font-bold text-wine underline">Retour à la vitrine</a>
    <div className="my-5 flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-4xl font-semibold sm:text-5xl">Administration</h1>{session && <button type="button" className={secondary} onClick={async () => { const { error: failure } = await client.auth.signOut(); setError(failure ? 'Déconnexion impossible.' : ''); setStatus('') }}>Se déconnecter</button>}</div>
    {children}
    <Notice error={error} message={status} />
  </main>
  // Affiche les vues selon l'état de connexion et les droits du compte.
  if (waiting) return shell(<p role="status">Vérification de la connexion…</p>)
  if (!session) return shell(<form onSubmit={login} className="grid max-w-md gap-4 rounded-sm border border-[#ddd0c5] bg-white p-5 sm:p-7">
    <p className="text-sm text-taupe">Accès réservé à l’administrateur de ROD Fashion.</p>
    <label className={field}>Adresse e-mail<input type="email" name="email" autoComplete="username" required defaultValue={adminEmail} className={input} /></label>
    <label className={field}>Mot de passe<input type="password" name="password" autoComplete="current-password" required defaultValue={adminPassword} className={input} /></label>
    <button type="submit" disabled={busy} className={primary}>{busy ? 'Connexion…' : 'Se connecter'}</button>
  </form>)
  if (!allowed) return shell(<p>Accès non autorisé.</p>)
  return shell(<>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Rubriques d’administration">
      {([['product', 'Catalogue'], ['article', 'Articles'], ['seo', 'SEO & entreprise']] as const).map(([key, label]) =>
        <button type="button" key={key} disabled={busy} aria-pressed={tab === key} className={`${secondary} aria-pressed:bg-wine aria-pressed:text-white`} onClick={() => { setTab(key); setDraft(undefined); setError(''); setStatus('') }}>{label}</button>)}
    </div>
    {stage && <div className="my-4 grid gap-2 rounded-sm bg-white p-3 text-sm" role="status">{stage}{stage === 'Envoi de la photo' && <><progress aria-label="Progression de l’envoi" className="w-full accent-wine" value={progress} max={100} />{progress} %</>}</div>}
    {tab === 'seo' ? <form onSubmit={saveSettings} className="my-5 grid gap-6 rounded-sm border border-[#ddd0c5] bg-white p-4 sm:p-6">
      <div><h2 className="font-display text-2xl font-semibold">Référencement et entreprise</h2><p className="mt-1 text-sm text-taupe">Modifiez le référencement du site, les informations de l’entreprise et sa photo. Le référencement, les balises ALT et les photos de chaque modèle ou article se modifient dans les rubriques « Catalogue » et « Articles ».</p></div>
      {sections.map(({ title, help, keys }) => <fieldset key={title} disabled={busy} className="grid gap-4 rounded-sm border border-[#e6ddd4] p-3 sm:p-4">
        <legend className="px-1 text-sm font-bold text-wine">{title}</legend>
        <p className="text-xs text-taupe">{help}</p>
        {keys.map(key => { const [, name, max, area] = fields.find(([k]) => k === key)!; return <TextField key={key} name={name} max={max} area={area} value={settings[key] || ''} placeholder={defaultText(key)} update={value => setSettings(s => ({ ...s, [key]: value }))} /> })}
      </fieldset>)}
      <StudioPhoto settings={{ ...settings, studio_image_url: settings.studio_image_url || studioUrl }} picture={studioFile} busy={busy} onPick={file => { setStudioFile(file); setRemoveStudio(false) }} onRemove={() => { setStudioFile(undefined); setRemoveStudio(true) }} />
      <fieldset disabled={busy} className="grid gap-4">
        <TextField name="Texte alternatif de la photo de l’entreprise (balise ALT)" value={settings.studio_image_alt || ''} update={value => setSettings(s => ({ ...s, studio_image_alt: value }))} max={250} help={altHelp} />
        <button type="submit" className={`${primary} justify-self-start`}>Enregistrer les paramètres</button>
      </fieldset>
    </form> : <>
      {!draft && <button id="admin-add" type="button" className={`${primary} my-5`} disabled={busy} onClick={e => { launcher.current = e.currentTarget; setDraft(initial(tab)); setError(''); setStatus('') }}>+ {tab === 'product' ? 'Ajouter un modèle' : 'Ajouter un article'}</button>}
      {draft ? <Editor key={draft.id || draft.kind} entry={draft} busy={busy} onSave={save} onCancel={closeEditor} />
        : <ul className="grid gap-3">{rows.filter(row => row.kind === tab).map(row =>
          <li key={row.id} className="rounded-sm border border-[#ddd0c5] bg-white p-4">
            <p className="text-base font-bold break-words">{row.name}</p><p className="mt-1 text-sm text-taupe">{row.visible ? 'Publié' : 'Masqué · brouillon'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={busy} onClick={e => void edit(row, e.currentTarget)}>Modifier</button>
              <button type="button" className={secondary} disabled={busy} onClick={() => void modify(row, false)}>{row.visible ? 'Masquer' : 'Publier'}</button>
              <button type="button" className={secondary} disabled={busy} onClick={() => void modify(row, true)}>Supprimer</button>
            </div>
          </li>)}</ul>}
      {!draft && !rows.some(row => row.kind === tab) && <p className="text-sm text-taupe">Aucun contenu pour le moment.</p>}
    </>}
  </>)
}
