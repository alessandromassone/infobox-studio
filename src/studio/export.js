export const visualProperties = [
  'display', 'box-sizing', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'position', 'top', 'left', 'right', 'bottom', 'z-index', 'transform', 'transform-origin',
  'overflow', 'overflow-wrap', 'word-break', 'white-space', 'hyphens',
  'margin', 'padding', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-radius', 'border-spacing', 'border-collapse', 'table-layout', 'caption-side',
  'background-color', 'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant',
  'line-height', 'letter-spacing', 'vertical-align', 'text-align', 'text-indent', 'text-decoration',
  'list-style-type', 'list-style-position', 'flex', 'flex-direction', 'flex-wrap',
  'align-items', 'align-self', 'justify-content', 'gap', 'object-fit', 'object-position', 'opacity',
]

function embedImage(url) {
  return fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(10000) })
    .then((response) => {
      if (!response.ok) throw new Error('Immagine non disponibile')
      return response.blob()
    })
    .then((blob) => {
      if (!blob.type.startsWith('image/')) throw new Error('Formato immagine non valido')
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    })
}

export async function captureInfobox(frame, { allowRemoteImages = false } = {}) {
  const box = frame?.firstElementChild
  if (!box || (!box.textContent.trim() && !box.querySelector('img[src], hr'))) {
    throw new Error('Aggiungi contenuto alla scheda prima di esportare.')
  }

  await document.fonts.ready
  await Promise.all([...box.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)))
  const { width, height } = box.getBoundingClientRect()
  if (!width || !height) throw new Error('Apri l’anteprima prima di esportare.')

  const clone = box.cloneNode(true)
  const originals = [box, ...box.querySelectorAll('*')]
  const copied = [clone, ...clone.querySelectorAll('*')]
  const images = new Map()
  const pending = []

  originals.forEach((element, index) => {
    const target = copied[index]
    const computed = getComputedStyle(element)
    target.removeAttribute('style')
    for (const property of visualProperties) {
      const value = computed.getPropertyValue(property)
      if (value) target.style.setProperty(property, value)
    }
    // Text may wrap differently in the print browser. Let content set its own height.
    if (!element.style.height && !['IMG', 'BUTTON'].includes(element.tagName)) {
      target.style.removeProperty('height')
    }
    if (element.parentElement && getComputedStyle(element.parentElement).display === 'flex') {
      target.style.removeProperty('width')
    }
    if (element instanceof HTMLImageElement && (element.currentSrc || element.src)) {
      const source = element.currentSrc || element.src
      target.removeAttribute('loading')
      target.removeAttribute('srcset')
      if (allowRemoteImages) {
        target.src = source
      } else {
        if (!images.has(source)) images.set(source, source.startsWith('data:image/') ? Promise.resolve(source) : embedImage(source))
        pending.push(images.get(source).then((data) => { target.src = data }))
      }
    }
  })
  clone.style.margin = '0'
  clone.style.maxWidth = 'none'
  clone.style.width = `${width}px`
  clone.style.boxSizing = 'border-box'

  try {
    await Promise.all(pending)
  } catch {
    throw new Error('Una delle immagini non è accessibile per il download. Puoi caricarla dal dispositivo o usare Stampa dal browser.')
  }

  return { markup: clone.outerHTML, width, height }
}

export function printDocument({ markup, width, height, widthMm }, isolated = false) {
  const pageWidthPx = widthMm * 96 / 25.4
  const factor = pageWidthPx / width
  const pageHeightMm = Math.ceil((height * factor + 2) * 25.4 / 96 * 100) / 100
  const csp = isolated ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">` : ''
  return `<!doctype html><html lang="it"><head><meta charset="utf-8">${csp}
    <style>
      @page { size: ${widthMm}mm ${pageHeightMm}mm; margin: 0 }
      html, body { margin: 0; padding: 0; width: ${widthMm}mm; height: ${pageHeightMm}mm; overflow: hidden }
      * { print-color-adjust: exact; -webkit-print-color-adjust: exact }
      #artwork { position: absolute; width: ${width}px; zoom: ${factor}; }
    </style></head>
    <body><div id="artwork">${markup}</div></body></html>`
}

export async function exportInfobox(frame, name, format, widthMm) {
  const snapshot = await captureInfobox(frame)
  const body = JSON.stringify({ ...snapshot, format, widthMm })
  if (new Blob([body]).size > 4_000_000) {
    throw new Error('Le immagini sono troppo grandi per il download. Riduci i file o usa Stampa dal browser.')
  }
  const response = await fetch('/api/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.message || 'Esportazione non riuscita.')
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.download = `${name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 100) || 'infobox'}.${format}`
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export async function printInfobox(frame, widthMm) {
  const snapshot = await captureInfobox(frame, { allowRemoteImages: true })
  const iframe = document.createElement('iframe')
  iframe.title = 'Stampa infobox'
  iframe.style.cssText = 'position:fixed; right:0; bottom:0; width:1px; height:1px; border:0'
  iframe.onload = () => {
    const printWindow = iframe.contentWindow
    printWindow.addEventListener('afterprint', () => iframe.remove(), { once: true })
    printWindow.focus()
    printWindow.print()
    setTimeout(() => iframe.remove(), 60000)
  }
  iframe.srcdoc = printDocument({ ...snapshot, widthMm })
  document.body.append(iframe)
}
