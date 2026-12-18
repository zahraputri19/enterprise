// accesslog.js
// Satu baris log untuk setiap request yang selesai: apa, berapa lama, hasilnya apa.
import { log } from './logger.js'

// Endpoint pemantauan dipanggil terus-menerus. Dicatat di level debug supaya
// tidak membanjiri log, dan tidak dihitung sebagai lalu lintas pengguna.
const INTERNAL = /^\/(metrics$|health\/)/

export function accessLog(req, res, next) {
  const started = performance.now()
  const path = req.originalUrl.split('?')[0] // query string bisa memuat data sensitif
  const internal = INTERNAL.test(path)

  // 'close' selalu terjadi, baik response selesai dikirim maupun client memutus koneksi.
  res.on('close', () => {
    const aborted = !res.writableFinished
    const status = aborted ? 499 : res.statusCode // 499: client pergi sebelum dijawab (kebiasaan nginx)
    const elapsed = performance.now() - started
    const ms = Math.round(elapsed)
    const level = internal ? 'debug' : status >= 500 ? 'error' : 'info'

    log[level]('request selesai', {
      requestId: req.id,
      method: req.method,
      path,
      status,
      ms,
      userId: req.user?.id,
    })
  })

  next()
}