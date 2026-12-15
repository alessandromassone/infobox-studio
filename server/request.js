export function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

export async function parseBody(req, maxBytes) {
  if (Number(req.headers['content-length']) > maxBytes) return { status: 413, message: 'Request is too large.' }
  try {
    let source
    if (req.body !== undefined) {
      source = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body)
      if (Buffer.byteLength(source) > maxBytes) return { status: 413, message: 'Request is too large.' }
    } else {
      let size = 0
      const chunks = []
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length
        if (size > maxBytes) {
          req.resume()
          return { status: 413, message: 'Request is too large.' }
        }
        chunks.push(chunk)
      }
      source = Buffer.concat(chunks)
    }
    return { body: JSON.parse(source) }
  } catch {
    return { status: 400, message: 'Invalid JSON request.' }
  }
}
