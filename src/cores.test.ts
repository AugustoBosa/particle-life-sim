import { expect, test } from 'vitest'
import { CORES, CORES_LARGA, DALTONICAS, definirDaltonico, nomeCor, paleta } from './cores'
import { MAX_CORES } from './physics.js'
import { VISOES, ciede2000, medir, qualidade } from '../scripts/limite-cores.mjs'

test('CIEDE2000 confere com os pares de referência de Sharma et al.', () => {
  expect(ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3)
  expect(ciede2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3)
  expect(ciede2000([22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619])).toBeCloseTo(2.0373, 3)
})

test('a paleta larga não perde para a de 8 em nenhuma medida', () => {
  expect(CORES_LARGA).toHaveLength(MAX_CORES)
  const hoje = medir(CORES), larga = medir(CORES_LARGA)
  for (const k of Object.keys(hoje) as (keyof typeof hoje)[]) expect(larga[k], k).toBeGreaterThanOrEqual(hoje[k])
})

test('até 8 cores a paleta é a de sempre; toda cor tem nome próprio', () => {
  expect(paleta(8)).toBe(CORES)
  for (const n of [8, MAX_CORES]) expect(new Set(Array.from({ length: n }, (_, k) => nomeCor(k, n))).size).toBe(n)
})

test('modo daltônico: o pior par se separa nas quatro visões', () => {
  const regua = medir(CORES), pior = (p: string[]) => Math.min(...VISOES.map((v) => qualidade(p, regua, v)))
  expect(pior(CORES)).toBeLessThan(0.06) // sem o modo
  ;[1, 0.85, 0.57].forEach((min, k) => expect(pior(DALTONICAS[k])).toBeGreaterThanOrEqual(min))
  expect(pior(['#4DA3FF', '#FF9F1C'])).toBeGreaterThan(2) // atrai × repele
  definirDaltonico(true)
  for (let n = 2; n <= MAX_CORES; n++) {
    expect(paleta(n).length).toBeGreaterThanOrEqual(n)
    expect(new Set(Array.from({ length: n }, (_, k) => nomeCor(k, n))).size).toBe(n)
  }
  definirDaltonico(false)
  expect(paleta(8)).toBe(CORES)
})
