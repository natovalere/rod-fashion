import { createRoot, hydrateRoot } from 'react-dom/client'
import App, { resolvePage } from './App'
import { defaults, getPublic, previewContent, type Content } from './content'
import './index.css'

// Détermine le chemin demandé et récupère les données intégrées au HTML serveur.
const root = document.getElementById('root')!
const base = import.meta.env.BASE_URL.replace(/\/$/, '')
const path = (location.pathname.startsWith(`${base}/`) ? location.pathname.slice(base.length) : location.pathname).replace(/\/+$/, '') || '/'
const json = document.getElementById('rod-content')?.textContent
const snapshot = json ? JSON.parse(json) as Content : undefined

// Hydrate le rendu serveur existant ou monte l'application côté client.
if (snapshot && path !== '/admin') {
  hydrateRoot(root, <App path={path} content={snapshot} />)
} else {
  const client = createRoot(root)
  const show = (content: Content) => {
    const page = resolvePage(path, content)
    if (page.kind === 'detail') document.title = page.entry.seo_title || `${page.entry.name} | ROD Fashion`
    if (page.kind === 'home') document.title = content.settings.seo_title
    if (page.kind === 'journal') document.title = 'Le Journal ROD | Mode africaine à Lomé'
    if (page.kind === 'admin') document.title = 'Administration | ROD Fashion'
    client.render(<App path={path} content={content} />)
  }
  if (path === '/admin') {
    // L'espace d'administration reste exclu de l'indexation des moteurs de recherche.
    if (!document.querySelector('meta[name="robots"]')) {
      const meta = document.createElement('meta')
      meta.name = 'robots'; meta.content = 'noindex, nofollow'
      document.head.append(meta)
    }
    show({ entries: [], settings: defaults })
  } else {
    // En développement, affiche d'abord les données de démonstration, puis charge le contenu public.
    void (async () => {
      if (import.meta.env.DEV) show(await previewContent())
      else show({ entries: [], settings: defaults })
      show(await getPublic(true))
    })()
  }
}
