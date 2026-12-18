import assert from 'node:assert/strict'
import test from 'node:test'
import { recordBreakerState, recordHttpRequest, recordUpstreamRetry, renderMetrics } from '../metrics.js'

test('metrics.js mencatat HTTP request, retry, dan status circuit breaker', () => {
  recordHttpRequest({ method: 'GET', route: '/catalog', status: 200, durationMs: 42 })
  recordUpstreamRetry({ upstream: 'product-service' })
  recordBreakerState({ upstream: 'product-service', state: 'open' })

  const output = renderMetrics()
  assert.match(output, /http_requests_total\{method="GET",route="\/catalog",status="200"\} \d+/)
  assert.match(output, /upstream_retries_total\{upstream="product-service"\} \d+/)
  assert.match(output, /circuit_breaker_state\{upstream="product-service"\} 2/)
})

test('GET /health/stats mengembalikan status ok dan daftar circuit breaker', async () => {
  const res = await fetch('http://localhost:8080/health/stats')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.status, 'ok')
  assert.equal(body.service, 'gateway')
  assert.ok(body.breakers.product)
})

test('GET /metrics mengembalikan format teks Prometheus', async () => {
  const res = await fetch('http://localhost:8080/metrics')
  assert.equal(res.status, 200)
  const text = await res.text()
  assert.match(text, /# HELP http_requests_total/)
  assert.match(text, /# TYPE circuit_breaker_state gauge/)
})