import { describe, expect, it } from 'vitest'
import { cancelOrder, equityOf, newAccount, openPosition, placeOrder, stepAccount } from '../src'
const c = (o: number, h: number, l: number, x: number) => ({ t: 1, o, h, l, c: x, v: 1 }), base = { id: 'a', symbol: 'X', side: 'buy', qty: 1 } as const
describe('Órdenes en espera y varios activos', () => {
  it('la límite se ejecuta solo al tocar su precio y la stop al superarlo', () => {
    let a = placeOrder(newAccount(1000, 0), { ...base, type: 'limit', price: 95, sl: 90 }, 100)
    a = stepAccount(a, c(100, 101, 96, 97), 'X'); expect(a.positions).toHaveLength(0)
    a = stepAccount(a, c(97, 98, 94, 96), 'X'); expect(a.positions[0]).toMatchObject({ entry: 95, risk: 5 }); expect(a.pending).toHaveLength(0)
    const s = stepAccount(placeOrder(newAccount(1000, 0), { ...base, type: 'stop', price: 105 }, 100), c(107, 108, 106, 107), 'X'); expect(s.positions[0]!.entry).toBe(107)
  })
  it('valida el lado del precio y permite cancelar', () => {
    expect(() => placeOrder(newAccount(), { ...base, type: 'limit', price: 105 }, 100)).toThrow(/debajo/); expect(() => placeOrder(newAccount(), { ...base, side: 'sell', type: 'stop', price: 105 }, 100)).toThrow(/debajo/)
    expect(cancelOrder(placeOrder(newAccount(), { ...base, type: 'limit', price: 95 }, 100), 'a').pending).toHaveLength(0)
  })
  it('valora cada posición con el precio de su activo', () => {
    let a = openPosition(newAccount(1000, 0), base, 100, 1); a = openPosition(a, { ...base, id: 'b', symbol: 'Y' }, 10, 1)
    expect(equityOf(a, (p) => (p.symbol === 'X' ? 110 : 8))).toBe(1008); expect(stepAccount(a, c(10, 10, 8, 8), 'Y', (p) => (p.symbol === 'X' ? 110 : 8)).equity.at(-1)!.v).toBe(1008)
  })
})
