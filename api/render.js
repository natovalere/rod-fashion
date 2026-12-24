import { respond } from '../rod-server/render.js'

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    res.statusCode = 405
    return res.end()
  }
  const requestUrl = new URL(req.url, 'https://localhost')
  const candidate = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
    || `https://${req.headers.host || 'localhost'}`
  let origin
  try { origin = new URL(candidate).origin } catch { origin = 'https://localhost' }
  const internal = requestUrl.pathname === '/api/render'
  // Vercel forwards the path in a named route capture. Direct function requests are not public pages.
  if (internal && !req.headers['x-rod-route']) {
    res.statusCode = 404
    res.setHeader('X-Robots-Tag', 'noindex')
    return res.end('Page introuvable.')
  }
  const path = internal ? String(req.headers['x-rod-route']) : requestUrl.pathname
  const result = await respond(path, origin, { google: process.env.GOOGLE_SITE_VERIFICATION, bing: process.env.BING_SITE_VERIFICATION })
  res.statusCode = result.status
  for (const [key, value] of Object.entries(result.headers)) res.setHeader(key, value)
  return res.end(req.method === 'HEAD' ? undefined : result.body)
}
