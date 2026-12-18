// context.js
// ID request yang ikut ke mana pun request itu pergi, tanpa dioper lewat parameter.
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'

const storage = new AsyncLocalStorage()

// ID dari luar hanya dipercaya kalau bentuknya wajar (mencegah log injection).
const VALID_ID = /^[A-Za-z0-9._-]{8,64}$/

export const getContext = () => storage.getStore() ?? {}

// Header yang dipasang pada setiap panggilan ke service.
export function propagationHeaders() {
  const requestId = storage.getStore()?.requestId
  return requestId ? { 'X-Request-Id': requestId } : {}
}

// Middleware pertama setelah cors: tentukan ID, kembalikan di response,
// lalu jalankan sisa request di dalam konteks yang memuat ID itu.
export function requestContext(req, res, next) {
  const incoming = req.get('x-request-id')
  req.id = VALID_ID.test(incoming ?? '') ? incoming : randomUUID()
  res.set('X-Request-Id', req.id)
  storage.run({ requestId: req.id }, next)
}