import { lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import { categories, fileURL, heroImage, imgURL, priceLabel, routeFor, social, whatsapp, type Content, type Entry, type Settings } from './content'

const Admin = lazy(() => import('./Admin'))
const wrap = 'mx-auto w-full max-w-[1320px] px-5 sm:px-8 xl:px-12'
const title = 'font-display text-[2.35rem] leading-[1.08] tracking-[-.04em] sm:text-[3.35rem]'
const eyebrow = 'text-sm font-bold tracking-[.16em] uppercase'
const goldButton = 'inline-flex min-h-12 items-center justify-center gap-3 rounded-sm bg-gold px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-[#d6a565]'
const greenButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-moss px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0b603b]'

// Icônes SVG utilisées dans les boutons et les différentes sections.
const drawings = {
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  diagonal: 'M6 18 18 6M7 6h11v11',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M18 6 6 18',
  hanger: 'M9.5 6.5a2.5 2.5 0 1 1 4 2l-1.5 1v2L3 17a1 1 0 0 0 .5 1.9h17A1 1 0 0 0 21 17l-9-5.5',
  measure: 'm3 15 12-12 6 6-12 12-6-6Zm9-9 2 2m-5 1 2 2m-5 1 2 2',
  scissors: 'm9 9 12 12M9 15 21 3M3 6a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm0 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
  pin: 'M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 0 1 14 0ZM9.5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',
  whatsapp: 'M20.5 11.8a8.4 8.4 0 0 1-12.6 7.3l-4.4 1.2 1.2-4.3A8.4 8.4 0 1 1 20.5 11.8ZM9 8c-.5-.6-1.2-.4-1.4.2-.5 1.3.4 3 1.8 4.4 1.4 1.5 3.5 2.6 4.8 2.1.7-.2 1.2-1 .9-1.4l-1.7-1c-.4-.2-.6.1-1 .6-.3.3-2.5-1.4-2.7-2.2l.4-.7L9 8Z',
  spark: 'M12 1c.8 7 3 9.2 11 11-8 1.8-10.2 4-11 11-.8-7-3-9.2-11-11 8-1.8 10.2-4 11-11Z',
  key: 'M14.5 9.5a4.5 4.5 0 1 1-4.3-4.5M14.5 9.5 21 3m0 0h-4m4 0v4m-6.5 2.5L9 15m-3 3-2.5 2.5',
}
function Icon({ name, size = 20 }: { name: keyof typeof drawings; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} className="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={drawings[name]} /></svg>
}

function Photo({ src, alt, className = '', eager = false, hero = false }: { src: string; alt: string; className?: string; eager?: boolean; hero?: boolean }) {
  const [failed, fail] = useState('')
  if (failed === src) return <div role="img" aria-label={alt} className={`flex items-center justify-center bg-[#eae0d5] p-3 text-center text-sm text-taupe ${className}`}>Visuel indisponible</div>
  return <img src={src} alt={alt} className={className} onError={() => fail(src)} loading={eager ? 'eager' : 'lazy'} decoding="async"
    fetchPriority={hero ? 'high' : undefined} srcSet={hero ? `${fileURL('/images/couture-wax-bogolan-lome-720.webp')} 720w, ${src} 1320w` : undefined} sizes={hero ? '(min-width: 1024px) 56vw, 100vw' : undefined} />
}

function Logo({ footer = false }: { footer?: boolean }) {
  const [failed, fail] = useState(false)
  return failed
    ? <span role="img" aria-label="ROD Fashion" className={`grid place-items-center ${footer ? 'h-40 w-24' : 'h-12 w-28 lg:h-16'}`}><Icon name="spark" size={28} /></span>
    : <img src={fileURL(footer ? '/images/logo-footer.png' : '/images/logo-header.png')} alt="ROD Fashion" width={footer ? 2255 : 1368} height={footer ? 3798 : 624} loading={footer ? 'lazy' : 'eager'} onError={() => fail(true)} className={footer ? 'h-40 w-auto object-contain' : 'h-12 w-auto object-contain lg:h-16'} />
}
function WhatsApp({ entry, iconOnly = false, className = '' }: { entry?: Entry; iconOnly?: boolean; className?: string }) {
  return <a href={whatsapp(entry)} target="_blank" rel="noopener noreferrer" aria-label={entry ? `Commander ${entry.name} sur WhatsApp` : 'Contacter ROD Fashion sur WhatsApp'} className={`${greenButton} ${className}`}>
    <Icon name="whatsapp" size={20} />{!iconOnly && <><span className="sm:hidden">{entry ? 'Commander' : 'WhatsApp'}</span><span className="hidden sm:inline">{entry ? 'Commander sur WhatsApp' : 'WhatsApp'}</span></>}
  </a>
}
const links = [['Accueil', '/'], ['Collections', '/#collections'], ['Sur-Mesure', '/#sur-mesure'], ['Contact', '/#contact']]

// En-tête du site et menu mobile, avec fermeture possible au clavier.
function Header({ path }: { path: string }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  return <header className="sticky top-0 z-30 border-b border-[#e8dfd6] bg-paper" onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus() } }}>
    <div className={`${wrap} flex h-[70px] items-center justify-between gap-3 lg:h-[88px]`}>
      <a className="inline-flex min-h-11 items-center" href={fileURL('/')}><Logo /></a>
      <nav aria-label="Navigation principale" className="hidden h-full items-center gap-8 md:flex lg:gap-10">{links.map(([label, href]) =>
        <a key={label} href={fileURL(href)} aria-current={(href === '/' && path === '/') || (label === 'Collections' && path.startsWith('/collections')) ? 'page' : undefined} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink hover:text-wine aria-[current=page]:text-wine aria-[current=page]:underline aria-[current=page]:decoration-gold aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8">{label}</a>)}</nav>
      <div className="flex items-center gap-2">
        <WhatsApp iconOnly className="!rounded-full !p-0 min-w-11" />
        <button type="button" ref={toggle} onClick={() => setOpen(!open)} aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-controls="mobile-menu" aria-expanded={open} className="grid size-11 place-items-center rounded-sm text-wine md:hidden"><Icon name={open ? 'close' : 'menu'} size={23} /></button>
      </div>
    </div>
    <nav id="mobile-menu" aria-label="Navigation mobile" hidden={!open} className="border-t border-[#e8dfd6] px-5 py-2 md:!hidden">{links.map(([label, href]) => <a className="flex min-h-11 items-center font-semibold" key={label} onClick={() => setOpen(false)} href={fileURL(href)}>{label}</a>)}</nav>
  </header>
}

function Hero() {
  return <section aria-labelledby="hero-title" className="grid bg-wine text-white lg:min-h-[550px] lg:grid-cols-[44fr_56fr] xl:min-h-[585px]">
    <div className="relative isolate flex items-center overflow-hidden px-6 py-12 sm:px-12 sm:py-16 lg:py-13 lg:pl-[max(3rem,calc((100vw-1224px)/2))] lg:pr-8">
      <svg aria-hidden="true" viewBox="0 0 280 300" fill="none" className="pointer-events-none absolute -bottom-16 -right-16 -z-10 w-[290px] text-gold/20">
        {[12, 32, 52, 72, 92, 112, 132].map(n => <path key={n} d={`M140 ${150-n} ${140+n} 150 140 ${150+n} ${140-n} 150Z`} stroke="currentColor" strokeWidth=".7" />)}
      </svg>
      <div className="max-w-[540px]">
        <p className={`${eyebrow} flex items-center gap-3 text-[#e9bb80]`}><span className="h-px w-7 bg-gold" /> Maison de couture · Lomé, Togo</p>
        <h1 id="hero-title" className="mt-6 font-display text-[clamp(2.85rem,7vw,5.5rem)] leading-[1.02] font-medium tracking-[-.056em] lg:text-[clamp(3.75rem,5.45vw,5.65rem)]">L’élégance du <em className="font-normal text-[#edbc80]">sur-mesure</em> à Lomé</h1>
        <p className="mt-6 max-w-[340px] text-base leading-7 text-[#f6e8e3]">Découvrez nos collections uniques et commandez votre tenue personnalisée</p>
        <a href="#collections" className={`${goldButton} mt-8 px-6`}>Voir le catalogue <Icon name="arrow" size={18} /></a>
      </div>
    </div>
    <figure className="relative min-h-[275px] overflow-hidden bg-[#835030] sm:min-h-[420px]">
      <Photo hero eager src={fileURL(heroImage)} alt="Deux modèles présentent une robe en wax ocre et un costume noir à empiècements bogolan." className="absolute inset-0 h-full w-full object-cover object-[52%_40%]" />
      <figcaption className="absolute right-4 bottom-4 flex items-center gap-2 border border-white/35 bg-[#311d15]/90 px-3 py-2 text-xs font-bold tracking-widest text-white uppercase sm:right-7 sm:bottom-6"><Icon name="spark" size={13} /> Wax • Bogolan • Tailoring</figcaption>
    </figure>
  </section>
}

const filters = [['all', 'Tout'], ['femmes', categories.femmes], ['hommes', categories.hommes], ['ceremonies', categories.ceremonies], ['new', 'Nouveautés']]

// Carte réutilisable présentant un modèle et son lien de commande.
function ProductCard({ entry }: { entry: Entry }) {
  const href = fileURL(routeFor(entry))
  return <article className="group flex min-w-0 flex-col overflow-hidden rounded-sm border border-[#e6ddd4] bg-white">
    <a href={href} aria-label={`Découvrir ${entry.name}`} className="relative block aspect-[3/4] overflow-hidden bg-[#eadfd1] focus-visible:-outline-offset-4">
      <Photo src={imgURL(entry)} alt={entry.image_alt} className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
      <span className="absolute top-2 left-2 rounded-sm bg-paper px-2 py-1 text-xs font-bold text-wine sm:top-4 sm:left-4 sm:px-3 sm:py-1.5">Sur-mesure</span>
      {entry.is_new && <span className="absolute right-2 bottom-2 rounded-sm bg-wine px-2 py-1 text-xs font-bold text-white sm:right-4 sm:bottom-4">Nouveauté</span>}
    </a>
    <div className="flex flex-1 flex-col items-start px-2.5 pt-2.5 pb-3 sm:px-5 sm:pt-4 sm:pb-5">
      <h3 className="font-display text-lg leading-tight font-semibold tracking-[-.02em] sm:text-2xl"><a className="inline-flex min-h-11 items-center hover:text-wine" href={href}>{entry.name}</a></h3>
      <p className="mb-3 text-sm font-bold text-wine sm:mb-4 sm:text-base">{priceLabel(entry.price)}{entry.price == null && <span className="ml-2 text-xs font-semibold text-taupe">Sur devis</span>}</p>
      <WhatsApp entry={entry} className="mt-auto w-full" />
    </div>
  </article>
}
function SectionHeader({ label, id, children, description }: { label: string; id: string; children: ReactNode; description: string }) {
  return <div className="mx-auto max-w-2xl text-center">
    <p className={`${eyebrow} flex items-center justify-center gap-3 text-wine`}><span className="h-px w-6 bg-gold" />{label}<span className="h-px w-6 bg-gold" /></p>
    <h2 className={`${title} mt-3.5`} id={id}>{children}</h2>
    <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-taupe sm:text-base">{description}</p>
  </div>
}
function Catalogue({ content }: { content: Content }) {
  const [active, setActive] = useState('all')
  const products = content.entries.filter(e => e.kind === 'product')
  // Le filtre actif peut cibler une catégorie ou les nouveautés.
  const visible = products.filter(entry => active === 'all' || (active === 'new' ? entry.is_new : entry.category === active))
  return <section id="collections" aria-labelledby="collection-title" className={`${wrap} pt-13 pb-16 sm:pt-17 sm:pb-22`}>
    <SectionHeader label="Le catalogue" id="collection-title" description="Des créations pensées à Lomé, façonnées une à une, à vos mesures.">Nos collections</SectionHeader>
    <div aria-label="Filtrer le catalogue" role="group" className="mt-7 flex gap-2 overflow-x-auto px-1 pt-1 pb-2 sm:justify-center sm:gap-3">
      {filters.map(([key, label]) => <button key={key} type="button" onClick={() => setActive(key)} aria-pressed={active === key} className="min-h-11 shrink-0 rounded-full border border-[#d9cabe] px-4 text-sm font-semibold whitespace-nowrap text-ink transition-colors hover:border-wine aria-pressed:border-wine aria-pressed:bg-wine aria-pressed:text-white sm:px-5">{label}</button>)}
    </div>
    <div className="mt-5 mb-4 flex items-center justify-between gap-3">
      <p aria-live="polite" className="text-sm font-semibold text-taupe">{visible.length} {visible.length === 1 ? 'création' : 'créations'}</p>
      {visible.some(e => e.illustrative) && <p className="text-right text-sm text-taupe">Prix indicatifs</p>}
    </div>
    {visible.length ? <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">{visible.map(entry => <ProductCard key={entry.id} entry={entry} />)}</div>
      : <p className="border border-[#e6ddd4] bg-white p-6 text-center text-sm text-taupe">{content.problem || (products.length ? 'Aucun modèle dans cette sélection.' : 'De nouvelles créations seront bientôt présentées ici.')}</p>}
  </section>
}
const steps = [
  ['hanger', 'Choisissez votre modèle', 'Explorez le catalogue et partagez votre modèle préféré avec nous sur WhatsApp.'],
  ['measure', 'Prenons vos mesures', 'À l’atelier à Lomé ou à distance, nous vous guidons pour prendre vos mesures.'],
  ['scissors', 'Confection et livraison', 'Votre tenue est confectionnée à Lomé. Convenons ensemble du retrait ou de la livraison.'],
] as const
function Process() {
  return <section id="sur-mesure" aria-labelledby="process-title" className="border-y border-[#e5d8c9] bg-[#f1e8de] py-14 sm:py-18">
    <div className={wrap}>
      <SectionHeader id="process-title" label="L’atelier" description="Du premier échange à la pièce finie, nous vous accompagnons à chaque étape.">Comment ça marche ?</SectionHeader>
      <ol className="mt-9 grid gap-4 sm:grid-cols-3 md:gap-6">{steps.map(([icon, name, copy], i) => <li key={icon} className="border border-[#e5d8c9] bg-paper p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between text-wine"><span className="grid size-12 place-items-center rounded-full bg-[#eddfcf]"><Icon name={icon} size={23} /></span><span className="font-display text-3xl text-[#80572f]">0{i + 1}</span></div>
        <h3 className="font-display text-2xl leading-tight">{name}</h3><p className="mt-2 text-sm leading-relaxed text-taupe">{copy}</p>
      </li>)}</ol>
      <div className="mt-8 text-center"><WhatsApp /></div>
    </div>
  </section>
}
function JournalCards({ articles }: { articles: Entry[] }) {
  return articles.length ? <div className="mx-auto mt-9 grid max-w-5xl gap-5 sm:grid-cols-2">{articles.map(entry => <article key={entry.id} className="overflow-hidden rounded-sm border border-[#e6ddd4] bg-white">
    <a href={fileURL(routeFor(entry))} aria-label={`Lire : ${entry.name}`} className="block aspect-[16/9] overflow-hidden bg-[#eadfd1] focus-visible:-outline-offset-4"><Photo src={imgURL(entry)} alt={entry.image_alt} className="h-full w-full object-cover object-[center_35%]" /></a>
    <div className="p-5 sm:p-6"><h3 className="font-display text-2xl font-semibold">{entry.name}</h3><p className="mt-2 line-clamp-2 text-sm leading-relaxed text-taupe">{entry.description}</p><a href={fileURL(routeFor(entry))} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-wine hover:underline">Lire l’article <Icon name="arrow" size={17} /></a></div>
  </article>)}</div> : <p className="mt-8 text-center text-sm text-taupe">Nos prochains conseils seront publiés ici.</p>
}
function Footer({ settings }: { settings: Settings }) {
  const accounts = [['Instagram', social(settings.instagram, 'instagram.com')], ['Facebook', social(settings.facebook, 'facebook.com')], ['TikTok', social(settings.tiktok, 'tiktok.com')], ['WhatsApp', whatsapp()]].filter(([, url]) => url)
  const studio = settings.studio_image_url || (settings.studio_image_path?.startsWith('/') ? fileURL(settings.studio_image_path) : '')
  return <footer id="contact" className="bg-wine text-white">
    <div className={`${wrap} grid gap-9 pt-12 pb-9 sm:grid-cols-[1fr_1fr] lg:grid-cols-[1.5fr_1fr_.65fr] lg:pt-14`}>
      <div>
        <a href={fileURL('/')} className="inline-flex"><Logo footer /></a><p className="mt-4 font-display text-2xl text-[#edbc80] italic" lang="en">Luxury in every stitch</p>
        <p className="mt-3 max-w-sm text-sm leading-6 text-[#f6e8e3]">{settings.about}</p>
      </div>
      <div className="sm:pt-4">
        <h2 className="font-display text-2xl">L’atelier</h2>
        {studio && <a href={studio} target="_blank" rel="noopener noreferrer" className="mt-4 block aspect-[4/3] w-full max-w-[280px] overflow-hidden rounded-sm bg-[#5c1a1d]"><Photo src={studio} alt={settings.studio_image_alt || 'L’atelier ROD Fashion à Lomé'} className="h-full w-full object-cover transition-transform duration-500 motion-safe:hover:scale-105" /></a>}
        <address className="mt-4 space-y-3 text-sm leading-6 text-[#f6e8e3] not-italic"><p className="flex items-center gap-2"><Icon name="pin" /> {settings.address ? `${settings.address}, Lomé, Togo` : 'Lomé, Togo'}</p><p className="flex items-center gap-2"><Icon name="clock" /> {settings.hours}</p></address>
        <WhatsApp className="mt-5" />
      </div>
      <div className="sm:pt-4">
        <h2 className="font-display text-2xl">Suivez-nous</h2>
        <ul className="mt-2">{accounts.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-[#f6e8e3] hover:underline">{label}<Icon name="diagonal" size={15} /></a></li>)}</ul>
        <a href={fileURL('/journal')} className="inline-flex min-h-11 items-center text-sm text-[#f6e8e3] hover:underline">Le Journal ROD</a>
      </div>
    </div>
    <div className={`${wrap} flex flex-wrap items-center justify-between gap-3 py-5`}>
      <p className="border-t border-white/25 pt-5 text-sm text-[#f6e8e3]">© 2026 ROD Fashion</p>
      <a href={fileURL('/admin')} aria-label="Espace administrateur — se connecter" title="Espace administrateur" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 px-3 text-[#f6e8e3] transition-colors hover:border-gold hover:text-gold"><span aria-hidden="true" className="text-base leading-none">🔑</span><Icon name="key" size={17} /><span className="text-xs font-semibold">Admin</span></a>
    </div>
  </footer>
}
function Breadcrumb({ leaf, product }: { leaf: string; product?: boolean }) {
  return <nav className="mb-5 flex flex-wrap items-center gap-x-2 text-sm text-taupe" aria-label="Fil d’Ariane">
    <a className="inline-flex min-h-11 items-center underline" href={fileURL('/')}>Accueil</a><span aria-hidden="true">/</span>
    <a className="inline-flex min-h-11 items-center underline" href={fileURL(product ? '/#collections' : '/journal')}>{product ? 'Collections' : 'Journal'}</a><span aria-hidden="true">/</span>
    <span aria-current="page">{leaf}</span>
  </nav>
}
function Detail({ entry }: { entry: Entry }) {
  const product = entry.kind === 'product'
  const category = categories[entry.category as keyof typeof categories]
  return <article className={`${wrap} pt-5 pb-14 sm:pt-8 sm:pb-20`}>
    <Breadcrumb leaf={entry.name} product={product} />
    {product ? <div className="grid items-start gap-7 sm:grid-cols-[1fr_1fr] sm:gap-12 lg:gap-18">
      <div className="aspect-[3/4] w-full max-w-[530px] overflow-hidden rounded-sm bg-[#eadfd1]"><Photo eager src={imgURL(entry)} alt={entry.image_alt} className="h-full w-full object-cover" /></div>
      <div className="max-w-xl sm:pt-5">
        <p className={`${eyebrow} text-wine`}>{category} · Sur-mesure</p><h1 className={`${title} mt-4`}>{entry.name}</h1>
        <p className="mt-5 text-lg font-bold text-wine">{priceLabel(entry.price)}{entry.illustrative && <span className="ml-2 text-sm font-medium text-taupe">Prix indicatif</span>}{entry.price == null && <span className="ml-2 text-sm font-medium text-taupe">Sur devis</span>}</p>
        <div className="mt-5 space-y-4 leading-relaxed text-taupe">{entry.description.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
        <WhatsApp entry={entry} className="mt-7 sm:px-5" />
        <p className="mt-4 text-sm leading-relaxed text-taupe">{entry.illustrative ? 'Visuel d’inspiration. Confirmez le tissu, le tarif et les délais avec l’atelier.' : 'Confection sur mesure à Lomé, Togo.'}</p>
      </div>
    </div> : <div className="mx-auto max-w-3xl">
      <p className={`${eyebrow} text-wine`}>Le Journal ROD</p><h1 className={`${title} mt-4`}>{entry.name}</h1>
      <div className="my-7 aspect-[16/9] overflow-hidden rounded-sm bg-[#eadfd1]"><Photo eager src={imgURL(entry)} alt={entry.image_alt} className="h-full w-full object-cover object-[center_35%]" /></div>
      <div className="space-y-5 leading-8 text-taupe">{entry.description.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
      <a href={fileURL('/journal')} className={`${goldButton} mt-8`}>Retour au journal <Icon name="arrow" size={17} /></a>
    </div>}
  </article>
}
export function resolvePage(path: string, content: Content) {
  if (path === '/') return { kind: 'home' as const }
  if (path === '/journal') return { kind: 'journal' as const }
  if (path === '/admin') return { kind: 'admin' as const }
  const entry = content.entries.find(e => routeFor(e) === path)
  return entry ? { kind: 'detail' as const, entry } : { kind: 'missing' as const }
}

// Sélectionne la vue à afficher et assemble la structure commune du site.
export default function App({ path, content }: { path: string; content: Content }) {
  const page = resolvePage(path, content)
  const articles = content.entries.filter(e => e.kind === 'article')
  if (page.kind === 'admin') return <Suspense fallback={<main className={`${wrap} py-12`}><h1 className={title}>Administration</h1><p className="mt-4" role="status">Chargement de l’espace sécurisé…</p></main>}><Admin /></Suspense>
  return <>
    <a href="#main" className="fixed z-50 -translate-y-full rounded-sm bg-paper px-4 py-3 text-sm font-bold text-wine focus:top-2 focus:left-2 focus:translate-y-0">Aller au contenu</a>
    <Header path={path} />
    <main id="main">
      {page.kind === 'home' && <><Hero /><Catalogue content={content} /><Process />{articles.length > 0 && <section className={`${wrap} py-14 sm:py-20`} aria-labelledby="journal-title"><SectionHeader label="Carnet d’atelier" id="journal-title" description="Matières, gestes et conseils pour porter et entretenir vos tenues.">Le Journal ROD</SectionHeader><JournalCards articles={articles.slice(0, 2)} /><div className="mt-8 text-center"><a href={fileURL('/journal')} className={goldButton}>Tous les articles <Icon name="arrow" size={18} /></a></div></section>}</>}
      {page.kind === 'detail' && <Detail key={page.entry.id} entry={page.entry} />}
      {page.kind === 'journal' && <section className={`${wrap} py-14 sm:py-20`}><p className={`${eyebrow} text-center text-wine`}>Carnet d’atelier</p><h1 className={`${title} mt-4 text-center`}>Le Journal ROD</h1><p className="mt-4 text-center text-taupe">Mode africaine contemporaine, tissus et conseils de l’atelier à Lomé.</p><JournalCards articles={articles} /></section>}
      {page.kind === 'missing' && <section className={`${wrap} py-20 text-center`}><h1 className={title}>{content.problem ? 'Page momentanément indisponible' : 'Page introuvable'}</h1><p className="mt-4 text-taupe">{content.problem || 'Cette page ou cette création n’est plus disponible.'}</p><a href={fileURL('/')} className={`${goldButton} mt-7`}>Retour à l’accueil <Icon name="arrow" size={18} /></a></section>}
    </main>
    <Footer settings={content.settings} />
  </>
}
