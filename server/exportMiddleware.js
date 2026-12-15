import process from 'node:process'
import { Buffer } from 'node:buffer'
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { parseFragment, serialize } from 'parse5'
import chromium from '@sparticuz/chromium'
import { printDocument, visualProperties } from '../src/studio/export.js'

const maxRequestBytes = 4_000_000
const validInlineStyle = /^(?!.*(?:url\s*\(|expression\s*\(|@|[\\<>]))[^;]*$/i
const styleProperties = new Set(visualProperties)
const printableTags = new Set([
  'a', 'b', 'br', 'button', 'div', 'em', 'figcaption', 'figure', 'hr', 'i', 'img', 'li', 'ol',
  'p', 'small', 'span', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th',
  'thead', 'time', 'tr', 'ul',
])
const globalAttributes = new Set(['class', 'title', 'style'])
const tagAttributes = {
  a: new Set(['href']),
  img: new Set(['src', 'alt']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan', 'scope']),
  time: new Set(['datetime']),
}
const imageData = /^data:image\/(?:png|jpeg|gif|webp|avif|bmp|tiff|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i

function filterStyles(styles) {
  return styles.split(';').filter((declaration) => {
    const colon = declaration.indexOf(':')
    return colon > 0 && styleProperties.has(declaration.slice(0, colon).trim())
      && validInlineStyle.test(declaration.slice(colon + 1).trim())
  }).join(';')
}

function isSafeAttribute(tag, { name, value }) {
  if (name === 'src') return tag === 'img' && imageData.test(value)
  if (name === 'href') return tag === 'a' && /^(?:https?:\/\/|mailto:)/i.test(value)
  return globalAttributes.has(name) || tagAttributes[tag]?.has(name)
}

function cleanChildren(node) {
  node.childNodes = node.childNodes.filter((child) =>
    child.nodeName === '#text' || (child.namespaceURI === 'http://www.w3.org/1999/xhtml' && printableTags.has(child.tagName))
  )
  for (const child of node.childNodes) {
    if (child.nodeName === '#text') continue
    child.attrs = child.attrs.filter((attr) => isSafeAttribute(child.tagName, attr))
    for (const attr of child.attrs) {
      if (attr.name === 'style') attr.value = filterStyles(attr.value)
    }
    cleanChildren(child)
  }
}

function sanitizeArtwork(markup) {
  const document = parseFragment(markup)
  cleanChildren(document)
  return serialize(document)
}
let active = 0
let browserPromise

function startBrowser() {
  const paths = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    process.platform === 'win32' && `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
    process.platform === 'win32' && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  ]
  const executablePath = paths.find((path) => path && existsSync(path))
  if (!executablePath) throw new Error('Per scaricare il file installa Chrome o indica il suo percorso in CHROME_PATH. Puoi anche usare Stampa dal browser.')
  return puppeteer.launch({ executablePath, headless: true, timeout: 15000, protocolTimeout: 25000 })
}

function browserInstance() {
  browserPromise ??= startBrowser()
    .then((browser) => {
      browser.once('disconnected', () => { browserPromise = undefined })
      return browser
    })
    .catch((error) => {
      browserPromise = undefined
      throw error
    })
  return browserPromise
}

async function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return JSON.parse(req.body)
    if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8'))
    return req.body
  }
  let total = 0
  const chunks = []
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    total += chunk.byteLength
    if (total > maxRequestBytes) {
      req.resume()
      throw new Error('Le immagini superano il limite di esportazione. Riduci la dimensione dei file.')
    }
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function parseRequest(req) {
  const size = Number(req.headers['content-length'] || 0)
  if (size > maxRequestBytes) throw new Error('Le immagini superano il limite di esportazione. Riduci la dimensione dei file.')
  const data = await readBody(req)
  if (!data || !['pdf', 'jpg'].includes(data.format) || typeof data.markup !== 'string' || Buffer.byteLength(data.markup) > maxRequestBytes
      || !Number.isFinite(data.width) || data.width < 1 || data.width > 3500
      || !Number.isFinite(data.height) || data.height < 1 || data.height > 10000
      || !Number.isFinite(data.widthMm) || data.widthMm < 25 || data.widthMm > 300
      || (data.format === 'pdf' && data.height * data.widthMm / data.width > 2000)) {
    throw new Error('Dimensioni o formato di esportazione non validi.')
  }
  return { ...data, markup: sanitizeArtwork(data.markup) }
}

async function render(data) {
  const cloud = process.env.VERCEL === '1' && process.platform === 'linux'
  const browser = cloud ? await puppeteer.launch({
    executablePath: await chromium.executablePath(),
    args: chromium.args,
    headless: 'shell',
    timeout: 15000,
    protocolTimeout: 25000,
  }) : await browserInstance()
  let context
  try {
    context = cloud ? browser.defaultBrowserContext() : await browser.createBrowserContext()
    const page = await context.newPage()
    await page.setJavaScriptEnabled(false)
    await page.setRequestInterception(true)
    page.on('request', (request) => {
      const action = request.url().startsWith('data:') ? request.continue() : request.abort()
      action.catch(() => {})
    })
    const jpeg = data.format === 'jpg'
    await page.setViewport({
      width: Math.ceil(jpeg ? data.width : data.widthMm * 96 / 25.4 + 8),
      height: jpeg ? Math.ceil(data.height) : Math.ceil(data.height * data.widthMm * 96 / 25.4 / data.width) + 10,
      deviceScaleFactor: jpeg ? 2 : 1,
    })
    const layout = jpeg ? { ...data, widthMm: data.width * 25.4 / 96 } : data
    await page.setContent(printDocument(layout, true), { waitUntil: 'load', timeout: 15000 })
    await page.emulateMediaType(jpeg ? 'screen' : 'print')
    const artworkHeight = await page.evaluate(async () => {
      await document.fonts.ready
      const artwork = document.getElementById('artwork')
      const box = artwork.getBoundingClientRect()
      const zoom = Number(getComputedStyle(artwork).zoom) || 1
      const contentBottom = [...artwork.querySelectorAll('*')]
        .reduce((bottom, element) => Math.max(bottom, element.getBoundingClientRect().bottom), box.bottom)
      return Math.max(contentBottom - box.top, artwork.scrollHeight * zoom)
    })
    // The deployed browser can select different font metrics from the editing browser.
    const heightPx = Math.ceil(artworkHeight + 3)
    const heightMm = heightPx * 25.4 / 96
    if (!Number.isFinite(heightPx) || heightPx < 1 || heightMm > 2000) {
      throw new Error('Invalid print dimensions after layout')
    }
    await page.addStyleTag({ content: `
      @page { size: ${layout.widthMm}mm ${heightMm}mm; margin: 0 }
      html, body { height: ${heightPx}px }
    ` })
    if (jpeg) {
      await page.setViewport({ width: Math.ceil(data.width), height: heightPx, deviceScaleFactor: 2 })
      return await page.screenshot({ type: 'jpeg', quality: 95 })
    }
    return await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 15000 })
  } finally {
    if (cloud) await browser.close()
    else if (context) await context.close()
  }
}

function errorResponse(res, status, message) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify({ message }))
}

export async function handleExport(req, res) {
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
    return errorResponse(res, 415, 'Richiesta di esportazione non valida.')
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') return errorResponse(res, 403, 'Origine della richiesta non valida.')
  if (active >= (process.env.VERCEL === '1' ? 1 : 2)) return errorResponse(res, 503, 'Esportazione occupata. Riprova tra poco.')

  active++
  try {
    let data
    try {
      data = await parseRequest(req)
    } catch (error) {
      return errorResponse(res, 400, error instanceof SyntaxError ? 'Richiesta di esportazione non valida.' : error.message)
    }
    const result = await render(data)
    res.setHeader('Content-Type', data.format === 'pdf' ? 'application/pdf' : 'image/jpeg')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    for (let offset = 0; offset < result.byteLength; offset += 256 * 1024) {
      res.write(result.subarray(offset, offset + 256 * 1024))
    }
    res.end()
  } catch (error) {
    if (res.headersSent || res.destroyed) {
      res.end()
      return
    }
    console.error('Infobox export failed:', error.message)
    const message = error.message.startsWith('Per scaricare') ? error.message : 'Il motore di esportazione non ha completato il file. Puoi usare Stampa dal browser.'
    errorResponse(res, 500, message)
  } finally {
    active--
  }
}

export default function exportMiddleware() {
  const attach = (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/api/export') return next()
      return handleExport(req, res)
    })
  }
  return { name: 'infobox-export', configureServer: attach, configurePreviewServer: attach }
}
