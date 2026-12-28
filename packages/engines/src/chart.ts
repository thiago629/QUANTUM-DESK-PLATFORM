/** Chart Engine — motor de gráficos propio sobre canvas (sin bibliotecas de terceros). */
import { clamp, num, uid, type Candle, type DrawKind, type Drawing, type IndicatorConfig, type Point } from '@qd/shared'
import { DrawingHistory, handles, hitTest, initialPoints, moveDrawing, primitives, TOOLS, type Projection } from './drawing'
import { computeIndicator, INDICATORS, type ComputedIndicator, type Series } from './indicators'

export type ChartType = 'candles' | 'bars' | 'line'
export type Tool = DrawKind | 'cursor' | 'erase'
export interface PriceLine { price: number; color: string; label: string; dash?: boolean }
export interface ChartOptions {
  logo?: string; decimals?: number; readOnly?: boolean; compact?: boolean; tz?: string
  onDrawings?(ds: Drawing[], h: { canUndo: boolean; canRedo: boolean }): void
  onSelect?(d: Drawing | null): void
  onToolDone?(): void
  onHover?(c: Candle | null): void
  onPick?(index: number): void
  onNeedHistory?(before: number): void
}
const C = { grid: '#141A25', axis: '#8A94A6', line: '#1E2633', up: '#1FC98B', down: '#F0525F', text: '#E8ECF2', accent: '#2F7BFF', bg: '#0A0D13' }
const FONT = '"Geist Mono Variable", ui-monospace, monospace'

export class ChartEngine {
  private ctx: CanvasRenderingContext2D
  private cs: Candle[] = []
  private step = 6e4
  private inds: ComputedIndicator[] = []
  private cfgs: IndicatorConfig[] = []
  private type: ChartType = 'candles'
  private right = 0
  private barW = 8
  private yr: [number, number] | null = null
  private lastRange: [number, number] = [0, 1]
  private w = 0
  private h = 0
  private raf = 0
  private cross: { x: number; y: number } | null = null
  private tool: Tool = 'cursor'
  private hist = new DrawingHistory()
  private draft: Drawing | null = null
  private sel: string | null = null
  private preview: Drawing[] | null = null
  private overlay: Drawing[] = []
  private lines: PriceLine[] = []
  private marks = new Map<number, string>()
  private ptrs = new Map<number, { x: number; y: number }>()
  private drag: { mode: 'pan' | 'price' | 'move' | 'draw' | 'pinch'; x: number; y: number; right: number; yr: [number, number]; barW: number; d?: Drawing; handle?: number; dist?: number; moved?: boolean; t0?: number; p0?: number } | null = null
  private style = { color: '#2F7BFF', width: 2 }
  private magnet = false
  private img: HTMLImageElement | null = null
  private ro: ResizeObserver
  private asked = 0
  private ac = new AbortController()

  constructor(private canvas: HTMLCanvasElement, private opt: ChartOptions = {}) {
    this.ctx = canvas.getContext('2d')!
    if (opt.logo) { this.img = new Image(); this.img.onload = () => this.draw(); this.img.src = opt.logo }
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement!)
    const o = { signal: this.ac.signal }
    canvas.addEventListener('pointerdown', this.down, o); canvas.addEventListener('pointermove', this.move, o)
    canvas.addEventListener('pointerup', this.up, o); canvas.addEventListener('pointercancel', this.up, o)
    canvas.addEventListener('pointerleave', () => { this.cross = null; this.opt.onHover?.(null); this.draw() }, o)
    canvas.addEventListener('wheel', this.wheel, { passive: false, signal: this.ac.signal })
    canvas.addEventListener('dblclick', () => { this.yr = null; this.draw() }, o)
    this.resize()
  }
  destroy() { this.ac.abort(); this.ro.disconnect(); cancelAnimationFrame(this.raf) }

  // ── API ──
  setData(cs: Candle[], o: { step?: number; decimals?: number; keepView?: boolean } = {}) {
    const old = this.cs, atEnd = this.right >= old.length - 1
    if (o.decimals !== undefined) this.opt.decimals = o.decimals
    this.step = o.step ?? (cs.length > 1 ? cs[1]!.t - cs[0]!.t : this.step)
    this.cs = cs
    if (o.keepView && old.length) {
      const first = cs.findIndex((c) => c.t === old[0]!.t)
      this.right += first > 0 ? first : 0
      if (atEnd) this.right += Math.max(0, cs.length - old.length - Math.max(first, 0))
    } else { this.yr = null; this.fit() }
    this.recompute()
  }
  /** Ajusta el zoom para que quepan todas las velas (ejercicios) o las últimas ~120 (laboratorio). */
  fit(all = this.opt.compact ?? false) {
    const n = all ? this.cs.length : Math.min(this.cs.length, Math.max(30, Math.round(this.plotW / 9))), pad = all ? 3 : 8
    this.measure(); this.barW = clamp(this.plotW / (n + pad), 1.5, 40); this.right = this.cs.length - 1 + pad * 0.7; this.yr = null; this.draw()
  }
  setIndicators(cfgs: IndicatorConfig[]) { this.cfgs = cfgs; this.recompute() }
  setType(t: ChartType) { this.type = t; this.draw() }
  setTool(t: Tool) { this.tool = t; this.draft = null; if (t !== 'cursor') this.select(null); this.canvas.style.cursor = t === 'cursor' ? 'crosshair' : t === 'erase' ? 'not-allowed' : 'copy'; this.draw() }
  setStyle(s: { color: string; width: number }) { this.style = s; if (this.sel) this.patchSelected(s) }
  setMagnet(on: boolean) { this.magnet = on }
  setPriceLines(l: PriceLine[]) { this.lines = l; this.draw() }
  setMarks(m: Map<number, string>) { this.marks = m; this.draw() }
  setOverlay(ds: Drawing[]) { this.overlay = ds; this.draw() }
  setDrawings(ds: Drawing[]) { this.hist.reset(ds); this.select(null); this.emit() }
  get drawings() { return this.hist.current }
  undo() { this.hist.undo(); this.select(null); this.emit() }
  redo() { this.hist.redo(); this.select(null); this.emit() }
  clear() { if (this.hist.current.length) { this.hist.commit(this.hist.current.filter((d) => d.locked)); this.select(null); this.emit() } }
  removeSelected() { const d = this.selected; if (d && !d.locked) { this.hist.commit(this.hist.current.filter((x) => x.id !== d.id)); this.select(null); this.emit() } }
  patchSelected(p: Partial<Drawing>) { const d = this.selected; if (!d) return; const n = { ...d, ...p }; this.hist.commit(this.hist.current.map((x) => (x.id === d.id ? n : x))); this.opt.onSelect?.(n); this.emit() }
  cancel() { this.draft = null; this.select(null); this.draw() }
  zoom(f: number) { this.zoomAt(this.plotW * 0.7, f) }
  snapshot() { this.render(); return this.canvas.toDataURL('image/png') }
  /** Coordenadas de pantalla de un punto de mercado (accesibilidad y pruebas). */
  locate(p: Point) { const pr = this.proj(); return { x: pr.x(p.t), y: pr.y(p.p) } }

  // ── Geometría ──
  private axisW = 58
  /** Ancho de la escala según el precio más largo, para que nunca se corte. */
  private measure() { this.ctx.font = `11px ${FONT}`; this.axisW = Math.max(46, ...[this.cs.at(-1), this.cs[0]].map((c) => Math.ceil(this.ctx.measureText(num(c?.h ?? 0, this.opt.decimals ?? 2)).width) + 16)) }
  private get plotW() { return Math.max(50, this.w - this.axisW) }
  private get subs() { return this.inds.filter((i) => INDICATORS[i.cfg.kind].pane === 'sub') }
  private get subH() { return this.subs.length ? Math.min(110, (this.h * 0.45) / this.subs.length) : 0 }
  private get priceH() { return Math.max(60, this.h - 24 - this.subH * this.subs.length) }
  private x(i: number) { return this.plotW - (this.right - i) * this.barW }
  private idx(x: number) { return this.right - (this.plotW - x) / this.barW }
  private indexOf(t: number): number {
    const cs = this.cs, n = cs.length
    if (!n) return 0
    if (t <= cs[0]!.t) return (t - cs[0]!.t) / this.step
    if (t >= cs[n - 1]!.t) return n - 1 + (t - cs[n - 1]!.t) / this.step
    let a = 0, b = n - 1
    while (b - a > 1) { const m = (a + b) >> 1; if (cs[m]!.t <= t) a = m; else b = m }
    return a + (t - cs[a]!.t) / (cs[b]!.t - cs[a]!.t)
  }
  private timeAt(i: number): number {
    const cs = this.cs, n = cs.length
    if (!n) return 0
    if (i <= 0) return cs[0]!.t + i * this.step
    if (i >= n - 1) return cs[n - 1]!.t + (i - n + 1) * this.step
    const a = Math.floor(i)
    return cs[a]!.t + (i - a) * (cs[a + 1]!.t - cs[a]!.t)
  }
  private range(): [number, number] {
    if (this.yr) return this.yr
    const a = Math.max(0, Math.floor(this.idx(0))), b = Math.min(this.cs.length - 1, Math.ceil(this.idx(this.plotW)))
    let lo = Infinity, hi = -Infinity
    for (let i = a; i <= b; i++) { lo = Math.min(lo, this.cs[i]!.l); hi = Math.max(hi, this.cs[i]!.h) }
    for (const l of this.lines) { const span = hi - lo; if (l.price > lo - span && l.price < hi + span) { lo = Math.min(lo, l.price); hi = Math.max(hi, l.price) } }
    if (!Number.isFinite(lo)) return this.lastRange
    const pad = (hi - lo) * 0.09 || hi * 0.01 || 1
    return (this.lastRange = [lo - pad, hi + pad])
  }
  private y(p: number, r = this.range()) { return this.priceH - ((p - r[0]) / (r[1] - r[0])) * this.priceH }
  private priceAt(y: number) { const r = this.range(); return r[0] + ((this.priceH - y) / this.priceH) * (r[1] - r[0]) }
  private proj(): Projection {
    const r = this.range()
    return { x: (t) => this.x(this.indexOf(t)), y: (p) => this.y(p, r), w: this.plotW, h: this.priceH, barMs: this.step, decimals: this.opt.decimals ?? 2 }
  }
  private point(x: number, y: number): Point {
    let i = this.idx(x), p = this.priceAt(y)
    if (this.magnet && i > -0.5 && i < this.cs.length - 0.5) {
      const c = this.cs[Math.round(i)]!, near = [c.o, c.h, c.l, c.c].sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0]!
      if (Math.abs(this.y(near) - y) < 24) { p = near; i = Math.round(i) }
    }
    return { t: this.timeAt(Math.round(i)), p }
  }

  // ── Interacción ──
  private get selected() { return this.hist.current.find((d) => d.id === this.sel) ?? null }
  private select(id: string | null) { this.sel = id; this.opt.onSelect?.(this.selected); this.draw() }
  private emit() { this.opt.onDrawings?.(this.hist.current, { canUndo: this.hist.canUndo, canRedo: this.hist.canRedo }); this.draw() }
  private pos(e: PointerEvent | WheelEvent) { const r = this.canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) * this.w) / r.width, y: ((e.clientY - r.top) * this.h) / r.height } }
  private down = (e: PointerEvent) => {
    if (!this.cs.length) return
    const { x, y } = this.pos(e); this.ptrs.set(e.pointerId, { x, y })
    try { this.canvas.setPointerCapture(e.pointerId) } catch { /* puntero sintético */ }
    const base = { x, y, right: this.right, yr: this.range(), barW: this.barW }
    if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()] as [{ x: number; y: number }, { x: number; y: number }]; this.draft = null; this.drag = { ...base, mode: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2 }; return }
    if (x > this.plotW) { this.drag = { ...base, mode: 'price' }; return }
    if (y > this.priceH || this.opt.readOnly) { this.drag = { ...base, mode: 'pan' }; return }
    if (this.tool === 'erase') { const h = hitTest(this.hist.current, this.proj(), x, y, 9), d = h && this.hist.current.find((q) => q.id === h.id); if (d && !d.locked) { this.hist.commit(this.hist.current.filter((q) => q.id !== d.id)); this.emit() } return }
    if (this.tool !== 'cursor') {
      const p = this.point(x, y)
      if (this.draft) { this.draft = { ...this.draft, pts: [...this.draft.pts.slice(0, -1), p] }; this.drag = { ...base, mode: 'draw', moved: true }; return }
      const r = this.range(), pts = initialPoints(this.tool, p, { price: r[1] - r[0], time: (this.plotW / this.barW) * this.step }), d: Drawing = { id: uid(), kind: this.tool, pts, ...this.style }
      if (TOOLS[this.tool].points === 1) { this.finish(d); return }
      this.draft = { ...d, pts: [p, p] }; this.drag = { ...base, mode: 'draw' }; this.draw(); return
    }
    const h = hitTest(this.hist.current, this.proj(), x, y, e.pointerType === 'touch' ? 14 : 7)
    if (h) { this.select(h.id); this.drag = { ...base, mode: 'move', d: this.selected!, handle: h.handle, t0: this.idx(x), p0: this.priceAt(y) }; return }
    if (this.sel) this.select(null)
    this.drag = { ...base, mode: 'pan' }
  }
  private move = (e: PointerEvent) => {
    const { x, y } = this.pos(e), g = this.drag
    if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { x, y })
    this.cross = { x, y }
    if (g?.mode === 'pinch' && this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()] as [{ x: number; y: number }, { x: number; y: number }], i = g.right - (this.plotW - g.x) / g.barW
      this.barW = clamp((g.barW * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist!, 1.5, 60); this.right = i + (this.plotW - (a.x + b.x) / 2) / this.barW; this.limit()
    } else if (g) {
      if (Math.hypot(x - g.x, y - g.y) > 6) g.moved = true
      if (g.mode === 'pan') { this.right = g.right - (x - g.x) / this.barW; if (this.yr) { const k = ((y - g.y) / this.priceH) * (g.yr[1] - g.yr[0]); this.yr = [g.yr[0] + k, g.yr[1] + k] } this.limit() }
      if (g.mode === 'price') { const m = (g.yr[0] + g.yr[1]) / 2, k = Math.exp((y - g.y) / 200) * (g.yr[1] - g.yr[0]) / 2; this.yr = [m - k, m + k] }
      if (g.mode === 'move' && g.moved && g.d) {
        const di = Math.round(this.idx(x) - g.t0!), d = g.handle! >= 0 && this.magnet && g.d.kind !== 'long' && g.d.kind !== 'short' ? { ...g.d, pts: g.d.pts.map((q, i) => (i === g.handle && !g.d!.locked ? this.point(x, y) : q)) } : moveDrawing(g.d, g.handle!, di * this.step, this.priceAt(y) - g.p0!)
        this.preview = this.hist.current.map((q) => (q.id === d.id ? d : q))
      }
    }
    if (this.draft) this.draft = { ...this.draft, pts: [...this.draft.pts.slice(0, -1), this.point(x, y)] }
    const i = Math.round(this.idx(x)); this.opt.onHover?.(this.cs[i] ?? null)
    this.draw()
  }
  private up = (e: PointerEvent) => {
    const g = this.drag, { x, y } = this.pos(e); this.ptrs.delete(e.pointerId)
    if (g?.mode === 'pinch') { this.drag = null; return }
    this.drag = null
    if (this.preview) { this.hist.commit(this.preview); this.preview = null; this.opt.onSelect?.(this.selected); this.emit() }
    if (this.draft && g?.mode === 'draw' && g.moved) {
      const d = this.draft
      if (d.pts.length >= TOOLS[d.kind].points) this.finish(d); else this.draft = { ...d, pts: [...d.pts, d.pts.at(-1)!] }
    }
    if (g?.mode === 'pan' && !g.moved && this.opt.onPick && y < this.priceH) { const i = Math.round(this.idx(x)); if (this.cs[i]) this.opt.onPick(i) }
    if (e.pointerType === 'touch') this.cross = null
    this.draw()
  }
  private finish(d: Drawing) { this.draft = null; this.hist.commit([...this.hist.current, d]); this.tool = 'cursor'; this.canvas.style.cursor = 'crosshair'; this.opt.onToolDone?.(); this.sel = d.id; this.opt.onSelect?.(d); this.emit() }
  private wheel = (e: WheelEvent) => {
    e.preventDefault(); const { x } = this.pos(e)
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.right += e.deltaX / this.barW; this.limit(); this.draw() } else this.zoomAt(x, Math.exp(-e.deltaY * 0.0014))
  }
  private zoomAt(x: number, f: number) { const i = this.idx(x); this.barW = clamp(this.barW * f, 1.5, 60); this.right = i + (this.plotW - x) / this.barW; this.limit(); this.draw() }
  private limit() {
    const n = this.cs.length; this.right = clamp(this.right, Math.min(5, n), n + this.plotW / this.barW - 5)
    if (this.idx(0) < 10 && n && this.asked !== this.cs[0]!.t) { this.asked = this.cs[0]!.t; this.opt.onNeedHistory?.(this.cs[0]!.t) }
  }
  private recompute() { this.inds = this.cfgs.map((c) => computeIndicator(c, this.cs)); this.draw() }
  private resize() {
    const p = this.canvas.parentElement!, dpr = Math.min(window.devicePixelRatio || 1, 3), first = !this.w
    this.w = p.clientWidth; this.h = p.clientHeight
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr
    this.canvas.style.width = `${this.w}px`; this.canvas.style.height = `${this.h}px`
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if ((first || this.opt.compact) && this.cs.length) this.fit(); else this.render()
  }
  private draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.render() }) }

  // ── Pintado ──
  private render() {
    this.measure()
    const g = this.ctx, { w, h, plotW, priceH } = this, dec = this.opt.decimals ?? 2
    g.fillStyle = C.bg; g.fillRect(0, 0, w, h)
    if (!this.cs.length || w < 10) return
    const r = this.range(), a = Math.max(0, Math.floor(this.idx(0)) - 1), b = Math.min(this.cs.length - 1, Math.ceil(this.idx(plotW)) + 1)
    g.font = `11px ${FONT}`; g.textBaseline = 'middle'
    // Rejilla y escala de precios
    const raw = (r[1] - r[0]) / Math.max(3, priceH / 56), mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw
    g.lineWidth = 1
    for (let p = Math.ceil(r[0] / st) * st; p < r[1]; p += st) { const y = Math.round(this.y(p, r)) + 0.5; if (y < 8 || y > priceH - 6) continue; this.seg(0, y, plotW, y, C.grid); g.fillStyle = C.axis; g.textAlign = 'left'; g.fillText(num(p, dec), plotW + 7, y) }
    const every = Math.max(1, Math.ceil(92 / this.barW)), e0 = Math.ceil(this.idx(0) / every) * every
    g.textAlign = 'center'
    for (let i = e0; i <= this.idx(plotW); i += every) { const x = Math.round(this.x(i)) + 0.5; this.seg(x, 0, x, h - 24, C.grid); g.fillStyle = C.axis; if (x > 34 && x < plotW - 20) g.fillText(this.time(this.timeAt(i)), x, h - 11) }
    g.save(); g.beginPath(); g.rect(0, 0, plotW, priceH); g.clip()
    // Volumen
    if (this.cfgs.some((c) => c.kind === 'VOL')) { let mv = 0; for (let i = a; i <= b; i++) mv = Math.max(mv, this.cs[i]!.v); for (let i = a; i <= b && mv; i++) { const c = this.cs[i]!, vh = (c.v / mv) * priceH * 0.17; g.fillStyle = (c.c >= c.o ? C.up : C.down) + '45'; g.fillRect(this.x(i) - this.barW * 0.36, priceH - vh, Math.max(1, this.barW * 0.72), vh) } }
    // Precio
    const bw = Math.max(1, Math.round(this.barW * 0.68))
    if (this.type === 'line') this.series(this.cs.map((c) => c.c), a, b, (v) => this.y(v, r), C.accent, 2)
    else for (let i = a; i <= b; i++) {
      const c = this.cs[i]!, x = Math.round(this.x(i)), col = c.c >= c.o ? C.up : C.down, yo = this.y(c.o, r), yc = this.y(c.c, r), mark = this.marks.get(i)
      if (mark) { g.fillStyle = mark + '38'; g.fillRect(x - this.barW / 2, this.y(c.h, r) - 10, this.barW, this.y(c.l, r) - this.y(c.h, r) + 20); g.fillStyle = mark; g.beginPath(); g.arc(x, this.y(c.h, r) - 16, 4, 0, 7); g.fill() }
      this.seg(x + 0.5, this.y(c.h, r), x + 0.5, this.y(c.l, r), col)
      if (this.type === 'bars') { this.seg(x - bw / 2, yo, x, yo, col); this.seg(x, yc, x + bw / 2, yc, col) } else { g.fillStyle = col; g.fillRect(x - Math.floor(bw / 2), Math.min(yo, yc), bw, Math.max(1, Math.abs(yc - yo))) }
    }
    for (const ind of this.inds) if (INDICATORS[ind.cfg.kind].pane === 'price') for (const l of ind.lines) this.series(l.s, a, b, (v) => this.y(v, r), l.color, 1.5)
    // Dibujos
    const pr = this.proj()
    for (const d of this.overlay) this.paint(d, pr, false)
    for (const d of this.preview ?? this.hist.current) this.paint(d, pr, d.id === this.sel)
    if (this.draft) this.paint(this.draft, pr, true)
    for (const l of this.lines) { const y = this.y(l.price, r); this.seg(0, y, plotW, y, l.color, 1, l.dash ?? true); g.fillStyle = l.color; g.textAlign = 'left'; g.fillText(l.label, 8, y - 8) }
    // Marca circular, abajo a la izquierda
    if (this.img?.complete && this.img.naturalWidth) { const s = w < 520 ? 22 : 28; g.globalAlpha = 0.9; g.drawImage(this.img, 10, priceH - s - 10, s, s); g.globalAlpha = 1 }
    g.restore()
    this.subs.forEach((s, k) => this.subPane(s, k, a, b))
    // Último precio
    const last = this.cs.at(-1)!, ly = clamp(this.y(last.c, r), 9, priceH - 9), lc = last.c >= last.o ? C.up : C.down
    this.seg(0, ly, plotW, ly, lc + '70', 1, true); this.tag(ly, num(last.c, dec), lc, '#04110C')
    for (const l of this.lines) { const y = this.y(l.price, r); if (y > 0 && y < priceH) this.tag(y, num(l.price, dec), l.color, '#05070B') }
    this.seg(plotW + 0.5, 0, plotW + 0.5, h - 24, C.line); this.seg(0, h - 24.5, w, h - 24.5, C.line)
    // Cursor en cruz
    const cr = this.cross
    if (cr && cr.x < plotW && cr.y < h - 24) {
      const i = Math.round(this.idx(cr.x)), x = Math.round(this.x(i)) + 0.5
      this.seg(x, 0, x, h - 24, '#5B677C', 1, true); if (cr.y < priceH) { this.seg(0, cr.y, plotW, cr.y, '#5B677C', 1, true); this.tag(cr.y, num(this.priceAt(cr.y), dec), '#2A3446', C.text) }
      const t = this.time(this.timeAt(i), true), tw = g.measureText(t).width + 14, tx = clamp(x, tw / 2, plotW - tw / 2)
      g.fillStyle = '#2A3446'; g.fillRect(tx - tw / 2, h - 23, tw, 20); g.fillStyle = C.text; g.textAlign = 'center'; g.fillText(t, tx, h - 12)
    }
  }
  private seg(x1: number, y1: number, x2: number, y2: number, color: string, width = 1, dash = false) { const g = this.ctx; g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash ? [4, 4] : []); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]) }
  private series(s: Series, a: number, b: number, y: (v: number) => number, color: string, width: number) {
    const g = this.ctx; g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.beginPath(); let on = false
    for (let i = a; i <= b; i++) { const v = s[i]; if (v == null) { on = false; continue } if (on) g.lineTo(this.x(i), y(v)); else g.moveTo(this.x(i), y(v)); on = true }
    g.stroke()
  }
  private tag(y: number, text: string, bg: string, fg: string) { const g = this.ctx; g.fillStyle = bg; g.fillRect(this.plotW + 1, y - 9, this.axisW - 1, 18); g.fillStyle = fg; g.textAlign = 'left'; g.fillText(text, this.plotW + 7, y) }
  private subPane(s: ComputedIndicator, k: number, a: number, b: number) {
    const g = this.ctx, top = this.priceH + k * this.subH, H = this.subH, all = [...s.lines.map((l) => l.s), s.hist ?? []]
    let lo = s.range?.[0] ?? Infinity, hi = s.range?.[1] ?? -Infinity
    if (!s.range) for (const q of all) for (let i = a; i <= b; i++) { const v = q[i]; if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v) } }
    if (!Number.isFinite(lo) || hi === lo) { lo = 0; hi = 1 }
    const y = (v: number) => top + H - 8 - ((v - lo) / (hi - lo)) * (H - 24)
    this.seg(0, top + 0.5, this.w, top + 0.5, C.line)
    g.save(); g.beginPath(); g.rect(0, top, this.plotW, H); g.clip()
    for (const q of s.guides ?? []) this.seg(0, y(q), this.plotW, y(q), '#364155', 1, true)
    if (s.hist) for (let i = a; i <= b; i++) { const v = s.hist[i]; if (v != null) { g.fillStyle = (v >= 0 ? C.up : C.down) + '80'; g.fillRect(this.x(i) - this.barW * 0.35, Math.min(y(0), y(v)), Math.max(1, this.barW * 0.7), Math.abs(y(v) - y(0))) } }
    for (const l of s.lines) this.series(l.s, a, b, y, l.color, 1.5)
    const at = this.cross ? clamp(Math.round(this.idx(this.cross.x)), 0, this.cs.length - 1) : this.cs.length - 1, dec = s.cfg.kind === 'RSI' ? 1 : (this.opt.decimals ?? 2)
    g.fillStyle = C.axis; g.textAlign = 'left'; g.fillText(`${s.cfg.kind} ${s.cfg.params.join(' ')}   ${s.lines.map((l) => (l.s[at] == null ? '—' : num(l.s[at]!, dec))).join('  ')}`, 8, top + 11)
    g.restore(); g.fillStyle = C.axis; for (const q of s.guides ?? []) g.fillText(num(q, 0), this.plotW + 7, y(q))
  }
  private paint(d: Drawing, pr: Projection, active: boolean) {
    const g = this.ctx
    for (const s of primitives(d, pr)) {
      const col = s.color ?? d.color; g.globalAlpha = 'alpha' in s && s.alpha !== undefined ? s.alpha : 1
      if (s.k === 'line') {
        this.seg(s.x1, s.y1, s.x2, s.y2, col, s.width ?? d.width, s.dash)
        if (s.head) { const q = Math.atan2(s.y2 - s.y1, s.x2 - s.x1); g.fillStyle = col; g.beginPath(); g.moveTo(s.x2, s.y2); g.lineTo(s.x2 - 11 * Math.cos(q - 0.45), s.y2 - 11 * Math.sin(q - 0.45)); g.lineTo(s.x2 - 11 * Math.cos(q + 0.45), s.y2 - 11 * Math.sin(q + 0.45)); g.fill() }
      } else if (s.k === 'rect') { g.fillStyle = col; g.fillRect(s.x, s.y, s.w, s.h); if (s.border) { g.globalAlpha = 0.9; g.strokeStyle = col; g.lineWidth = d.width / 2 + 0.5; g.strokeRect(s.x, s.y, s.w, s.h) } } else {
        g.font = `${s.size ?? 11}px ${FONT}`; g.textAlign = s.align ?? 'left'; const tw = g.measureText(s.text).width
        if (s.box) { g.fillStyle = '#131924EE'; const bx = s.align === 'center' ? s.x - tw / 2 : s.align === 'right' ? s.x - tw : s.x; g.fillRect(bx - 6, s.y - 11, tw + 12, 22) }
        g.fillStyle = col; g.fillText(s.text, s.x, s.y); g.font = `11px ${FONT}`
      }
      g.globalAlpha = 1
    }
    if (active) for (const p of handles(d, pr)) { g.fillStyle = C.bg; g.strokeStyle = d.locked ? C.axis : C.text; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 4.5, 0, 7); g.fill(); g.stroke() }
  }
  private time(t: number, full = false) {
    const o: Intl.DateTimeFormatOptions = full ? { day: '2-digit', month: 'short', year: '2-digit', ...(this.step < 864e5 ? { hour: '2-digit', minute: '2-digit' } : {}) } : this.step >= 6048e5 ? { month: 'short', year: '2-digit' } : this.step >= 144e5 || new Date(t).getHours() === 0 ? { day: '2-digit', month: 'short' } : { hour: '2-digit', minute: '2-digit' }
    return new Date(t).toLocaleString('es-ES', { ...o, timeZone: this.opt.tz })
  }
}
