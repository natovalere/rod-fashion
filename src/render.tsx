import { renderToString } from 'react-dom/server'
import App, { resolvePage } from './App'
import { anonKey, defaults, getPublic, heroImage, phone, routeFor, social, supabaseUrl, type Content } from './content'
import template from '../dist/index.html?raw'

const escape = (s: string) => s.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!))
const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
const meta = (key: string, value: string, attribute = 'name') => `<meta ${attribute}="${key}" content="${escape(value)}">`
const absolute = (origin: string, url: string) => new URL(url, origin).href
const pageImage = (image: string) => image.startsWith('catalog/') ? `/media/${image.slice(8)}` : image
const adminHTML = '<main id="main"><h1>Administration</h1><p>Connectez-vous à votre compte pour gérer les contenus.</p></main>'
const empty: Content = { entries: [], settings: defaults }

// Prépare la page HTML côté serveur, avec son contenu et ses métadonnées SEO.
export function renderHTML(path: string, content: Content, origin: string, verification: { google?: string; bing?: string } = {}) {
  const page = resolvePage(path, content)
  const entry = page.kind === 'detail' ? page.entry : undefined
  const admin = page.kind === 'admin'
  const missing = page.kind === 'missing'
  const problem = Boolean(content.problem) && !admin
  const status = problem ? 503 : missing ? 404 : 200
  const indexable = status === 200 && !admin
  const title = entry ? entry.seo_title || `${entry.name} | ROD Fashion, Lomé` : page.kind === 'home' ? content.settings.seo_title
    : page.kind === 'journal' ? 'Le Journal ROD | Mode africaine et couture à Lomé' : admin ? 'Administration | ROD Fashion' : problem ? 'Service momentanément indisponible | ROD Fashion' : 'Page introuvable | ROD Fashion'
  const description = entry ? entry.seo_description || (entry.description.length > 155 ? `${entry.description.slice(0, 152).replace(/\s+\S*$/, '')}…` : entry.description)
    : page.kind === 'home' ? content.settings.seo_description : page.kind === 'journal' ? 'Explorez les tissus africains, les conseils de couture et les gestes de l’atelier ROD Fashion à Lomé.'
      : admin ? 'Espace d’administration réservé à ROD Fashion.' : 'Retrouvez les collections et les créations sur mesure de ROD Fashion à Lomé.'
  const canonical = absolute(origin, path)
  const image = absolute(origin, entry ? pageImage(entry.image_path) : heroImage)
  const company = content.settings
  const links = [social(company.instagram, 'instagram.com'), social(company.facebook, 'facebook.com'), social(company.tiktok, 'tiktok.com')].filter(Boolean)
  const org = {
    '@type': 'Organization', '@id': `${origin}/#organisation`, name: 'ROD Fashion', url: `${origin}/`,
    logo: absolute(origin, '/images/logo-header.png'),
    contactPoint: { '@type': 'ContactPoint', telephone: `+${phone}`, contactType: 'customer service', availableLanguage: 'fr' },
    ...(links.length ? { sameAs: links } : {}),
  }
  const store = {
    '@type': 'ClothingStore', '@id': `${origin}/#atelier`, name: 'ROD Fashion', url: `${origin}/`, description: company.about,
    image: absolute(origin, heroImage), telephone: `+${phone}`, parentOrganization: { '@id': org['@id'] },
    address: { '@type': 'PostalAddress', addressLocality: 'Lomé', addressCountry: 'TG', ...(company.address ? { streetAddress: company.address } : {}) },
    ...(company.hours === defaults.hours ? { openingHours: 'Mo-Sa 08:00-18:00' } : {}),
  }
  const breadcrumbs = entry ? {
    '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: entry.kind === 'product' ? 'Collections' : 'Journal', item: absolute(origin, entry.kind === 'product' ? '/#collections' : '/journal') },
      { '@type': 'ListItem', position: 3, name: entry.name, item: canonical },
    ],
  } : undefined
  const schema = entry?.kind === 'product' ? {
    '@type': 'Product', name: entry.name, description: entry.description, image, url: canonical, brand: { '@id': org['@id'] },
    ...(!entry.illustrative && entry.price ? { offers: { '@type': 'Offer', priceCurrency: 'XOF', price: entry.price, url: canonical } } : {}),
  } : entry ? {
    '@type': 'Article', headline: entry.name, description, image, url: canonical, inLanguage: 'fr',
    author: { '@id': org['@id'] }, publisher: { '@id': org['@id'] },
    dateModified: entry.updated_at, datePublished: entry.created_at,
  } : undefined
  const head = [
    `<title>${escape(title)}</title>`, meta('description', description),
    meta('robots', indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'),
    ...(indexable ? [
      `<link rel="canonical" href="${escape(canonical)}">`,
      meta('og:type', entry?.kind === 'article' ? 'article' : entry ? 'product' : 'website', 'property'),
      meta('og:locale', 'fr_TG', 'property'), meta('og:site_name', 'ROD Fashion', 'property'),
      meta('og:title', title, 'property'), meta('og:description', description, 'property'), meta('og:url', canonical, 'property'),
      meta('og:image', image, 'property'), meta('og:image:alt', entry?.image_alt || 'Créations ROD Fashion en wax et bogolan', 'property'),
      meta('twitter:card', 'summary_large_image'), meta('twitter:title', title), meta('twitter:description', description), meta('twitter:image', image),
      `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': [org, store, ...(breadcrumbs ? [breadcrumbs] : []), ...(schema ? [schema] : [])] })}</script>`,
    ] : []),
    ...(path === '/' && verification.google ? [meta('google-site-verification', verification.google)] : []),
    ...(path === '/' && verification.bing ? [meta('msvalidate.01', verification.bing)] : []),
  ].join('\n')
  const markup = admin ? adminHTML : renderToString(<App path={path} content={content} />)
  const snapshot = admin ? '' : `<script type="application/json" id="rod-content">${json(content)}</script>`
  return {
    status, indexable,
    html: template.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '').replace(/<meta\b[^>]*(?:property="og:[^"]+"|name="(?:description|robots|twitter:[^"]+)")[^>]*>/gi, '')
      .replace('</head>', () => `${head}\n</head>`)
      .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>${snapshot}`),
  }
}

// Génère la liste XML des pages publiques et de leurs dates de mise à jour.
export function sitemap(content: Content, origin: string) {
  const dates = [content.settings.updated_at, ...content.entries.map(e => e.updated_at)].filter((d): d is string => Boolean(d)).sort()
  const articles = content.entries.filter(e => e.kind === 'article')
  const paths = [
    ['/', dates.at(-1)], ['/journal', articles.map(e => e.updated_at).filter(Boolean).sort().at(-1)],
    ...content.entries.map(entry => [routeFor(entry), entry.updated_at]),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(([path, updated]) =>
    `\n<url><loc>${escape(absolute(origin, path!))}</loc>${updated ? `<lastmod>${escape(new Date(updated).toISOString())}</lastmod>` : ''}</url>`).join('')}\n</urlset>`
}
type Result = { status: number; headers: Record<string, string>; body: string | Uint8Array }
const common = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store' }

// Dirige chaque requête vers le sitemap, une image ou une page du site.
export async function respond(path: string, origin: string, verification?: { google?: string; bing?: string }): Promise<Result> {
  if (path === '/robots.txt') return { status: 200, body: `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, headers: { ...common, 'Content-Type': 'text/plain; charset=utf-8' } }
  const media = /^\/media\/([a-z0-9-]+\.webp)$/.exec(path)
  if (media) {
    try {
      const upstream = await fetch(`${supabaseUrl}/storage/v1/object/authenticated/rod-photos/catalog/${media[1]}`, {
        headers: { Authorization: `Bearer ${anonKey}`, apikey: anonKey }, signal: AbortSignal.timeout(7000),
      })
      if (upstream.ok && upstream.headers.get('content-type')?.startsWith('image/webp')) {
        return { status: 200, headers: { ...common, 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=0, must-revalidate' }, body: new Uint8Array(await upstream.arrayBuffer()) }
      }
      if (upstream.status >= 500) throw new Error('Media is unavailable')
    } catch { return { status: 503, headers: common, body: 'Image momentanément indisponible.' } }
    return { status: 404, headers: common, body: 'Image introuvable.' }
  }
  const hasContent = path === '/' || path === '/journal' || path === '/sitemap.xml' || /^\/(journal|collections)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)
  const content = hasContent ? await getPublic() : empty
  if (path === '/sitemap.xml') return content.problem
    ? { status: 503, body: 'Sitemap momentanément indisponible.', headers: { ...common, 'Retry-After': '60' } }
    : { status: 200, body: sitemap(content, origin), headers: { ...common, 'Content-Type': 'application/xml; charset=utf-8' } }
  const page = renderHTML(path, content, origin, verification)
  return {
    status: page.status, body: page.html,
    headers: { ...common, 'Content-Type': 'text/html; charset=utf-8', ...(!page.indexable ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}), ...(page.status === 503 ? { 'Retry-After': '60' } : {}) },
  }
}
