// metrics.js
// Pengumpul metrik sederhana format Prometheus (Counter, Gauge, Histogram/Summary ringan).

const httpRequests = new Map()       // key: method|route|status
const httpDurationSum = new Map()    // key: method|route
const httpDurationCount = new Map()  // key: method|route
const upstreamRequests = new Map()   // key: upstream|status
const upstreamRetries = new Map()    // key: upstream
const breakerStates = new Map()      // key: upstream -> 0 (closed), 1 (half-open), 2 (open)

const STATE_VALUE = { closed: 0, 'half-open': 1, open: 2 }

function inc(map, key, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by)
}

export function recordHttpRequest({ method, route, status, durationMs }) {
  inc(httpRequests, `${method}|${route}|${status}`)
  inc(httpDurationSum, `${method}|${route}`, durationMs)
  inc(httpDurationCount, `${method}|${route}`, 1)
}

export function recordUpstreamRequest({ upstream, status }) {
  inc(upstreamRequests, `${upstream}|${status}`)
}

export function recordUpstreamRetry({ upstream }) {
  inc(upstreamRetries, upstream)
}

export function recordBreakerState({ upstream, state }) {
  breakerStates.set(upstream, STATE_VALUE[state] ?? 0)
}

export function renderMetrics() {
  const lines = [
    '# HELP http_requests_total Total request HTTP yang masuk ke gateway.',
    '# TYPE http_requests_total counter',
  ]

  for (const [key, val] of httpRequests) {
    const [method, route, status] = key.split('|')
    lines.push(`http_requests_total{method="${method}",route="${route}",status="${status}"} ${val}`)
  }

  lines.push(
    '# HELP http_request_duration_ms Total durasi request HTTP dalam milidetik.',
    '# TYPE http_request_duration_ms summary',
  )
  for (const [key, sum] of httpDurationSum) {
    const [method, route] = key.split('|')
    const count = httpDurationCount.get(key) ?? 0
    lines.push(`http_request_duration_ms_sum{method="${method}",route="${route}"} ${sum.toFixed(2)}`)
    lines.push(`http_request_duration_ms_count{method="${method}",route="${route}"} ${count}`)
  }

  lines.push(
    '# HELP upstream_requests_total Total panggilan dari gateway ke service upstream.',
    '# TYPE upstream_requests_total counter',
  )
  for (const [key, val] of upstreamRequests) {
    const [upstream, status] = key.split('|')
    lines.push(`upstream_requests_total{upstream="${upstream}",status="${status}"} ${val}`)
  }

  lines.push(
    '# HELP upstream_retries_total Total percobaan ulang (retry) ke service upstream.',
    '# TYPE upstream_retries_total counter',
  )
  for (const [upstream, val] of upstreamRetries) {
    lines.push(`upstream_retries_total{upstream="${upstream}"} ${val}`)
  }

  lines.push(
    '# HELP circuit_breaker_state Status circuit breaker (0=closed, 1=half-open, 2=open).',
    '# TYPE circuit_breaker_state gauge',
  )
  for (const [upstream, val] of breakerStates) {
    lines.push(`circuit_breaker_state{upstream="${upstream}"} ${val}`)
  }

  return lines.join('\n') + '\n'
}