import { CONCEPT_NAMES, CURRICULUM, DOCS, LIBRARY } from '@qd/content'
import { buildExercise, difficultyFor, GENERATORS, localTutor, weakList, type Exercise } from '@qd/engines'
import { uid } from '@qd/shared'
import { Button, cx, IconButton, Mark, Modal, Select } from '@qd/ui'
import { History, ImagePlus, Plus, SendHorizontal, Square, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ExerciseView } from '@qd/ui/exercise'
import { Markdown } from '../components/Markdown'
import { app, dropDoc, live, putDoc, submit, toast } from '../core/app'
import { Link } from '../core/router'
import { api, hasBackend } from '../services/backend'

interface Msg { role: 'user' | 'assistant'; text: string; image?: string; links?: { title: string; href: string }[]; local?: boolean }
interface Chat { title: string; messages: Msg[] }
const IDEAS = ['¿Qué es el RSI y cuándo engaña?', 'Tamaño de posición con 5.000, riesgo 1 %, entrada 40 y stop 38', '¿Cómo distingo un barrido de una ruptura?', 'Explícame la esperanza matemática']
/** Reduce la imagen para enviarla y guardarla sin exceder los límites. */
export async function shrink(src: string, max = 1280): Promise<string> { const i = new Image(); i.src = src; await i.decode(); const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82) }

export function Intelligence() {
  const s = app.use((x) => x), [id, setId] = useState(() => live(app.get(), 'ai_conversations')[0]?.id ?? uid()), [msgs, setMsgs] = useState<Msg[]>(() => live<Chat>(app.get(), 'ai_conversations')[0]?.data.messages ?? []), [text, setText] = useState(''), [img, setImg] = useState<string | null>(null), [ctx, setCtx] = useState(''), [busy, setBusy] = useState(false), [hist, setHist] = useState(false), [cloud, setCloud] = useState(hasBackend && !!s.user && s.features.ai !== false), [ex, setEx] = useState<Exercise | null>(null), [topic, setTopic] = useState('')
  const abort = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), chats = live<Chat>(s, 'ai_conversations')
  useEffect(() => { const raw = sessionStorage.getItem('qd-chart'); if (!raw) return; sessionStorage.removeItem('qd-chart'); const { image, context } = JSON.parse(raw) as { image: string; context: string }; setCtx(context); setText('Analiza este gráfico: separa hechos de hipótesis.'); void shrink(image).then(setImg) }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  useEffect(() => () => abort.current?.abort(), [])
  const store = async (all: Msg[]) => putDoc<Chat>('ai_conversations', id, { title: all[0]!.text.slice(0, 60) || 'Análisis de imagen', messages: await Promise.all(all.slice(-40).map(async (m) => (m.image ? { ...m, image: await shrink(m.image, 360) } : m))) })
  async function send(q = text) {
    q = q.trim(); if ((!q && !img) || busy) return
    const mine: Msg = { role: 'user', text: q || 'Analiza la imagen.', image: img ?? undefined }, base = [...msgs, mine], context = ctx
    setMsgs(base); setText(''); setImg(null); setCtx(''); setBusy(true)
    const local = (note = '') => { const r = mine.image ? { text: 'Sin la IA conectada no puedo interpretar imágenes. Puedo explicarte conceptos, resolver cálculos y proponerte ejercicios de la academia.', links: [], known: true } : localTutor(q, DOCS); const all = [...base, { role: 'assistant' as const, text: note + r.text, links: r.links, local: true }]; setMsgs(all); void store(all) }
    try {
      if (!cloud) { local(); return }
      abort.current = new AbortController(); const r = await api('ai', { messages: base.slice(-20).map((m, i, l) => ({ role: m.role, text: m.text, image: i === l.length - 1 ? m.image : undefined })), context }, abort.current.signal)
      if (!r.ok) { const { error } = (await r.json().catch(() => ({}))) as { error?: string }; if (r.status === 503) setCloud(false); local(`${error ?? 'La IA no responde ahora.'} Te responde el tutor sin conexión.\n\n`); return }
      const reader = r.body!.getReader(), dec = new TextDecoder(); let out = ''
      for (;;) { const { done, value } = await reader.read(); if (done) break; out += dec.decode(value, { stream: true }); setMsgs([...base, { role: 'assistant', text: out }]) }
      void store([...base, { role: 'assistant', text: out || 'No he recibido respuesta. Inténtalo de nuevo.' }])
    } catch (e) { if (!abort.current?.signal.aborted) local(`${(e as Error).message} Te responde el tutor sin conexión.\n\n`) } finally { setBusy(false) }
  }
  const attach = async (f?: File) => { if (!f) return; if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Adjunta una imagen PNG, JPG o WebP.', 'error'); const u = URL.createObjectURL(f); try { setImg(await shrink(u)) } catch { toast('No se ha podido leer la imagen.', 'error') } finally { URL.revokeObjectURL(u) } }
  const practice = (c = topic) => { const names = Object.entries(GENERATORS).filter(([, g]) => !c || g.concept === c).map(([k]) => k), seed = Math.floor(Math.random() * 2 ** 31), n = names[seed % names.length]; if (n) setEx(buildExercise(CURRICULUM, `g:${n}`, seed, difficultyFor(s.progress, GENERATORS[n]!.concept))) }
  const weak = weakList(s.progress), concepts = [...new Set(Object.values(GENERATORS).map((g) => g.concept))]
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-190px)] max-w-3xl flex-col">
      <header className="mb-4 flex items-center gap-2"><h1 className="mr-auto text-2xl">Quantum Intelligence</h1><IconButton label="Conversaciones" onClick={() => setHist(true)}><History className="size-5" /></IconButton><IconButton label="Conversación nueva" onClick={() => { abort.current?.abort(); setId(uid()); setMsgs([]) }}><Plus className="size-5" /></IconButton></header>
      <p className={cx('mb-5 border-l-2 pl-3 text-[13px] text-soft', cloud ? 'border-blue' : 'border-warn')}>{cloud ? 'Respuestas de IA generativa: pueden contener errores. Contrasta lo importante. No ofrece señales ni asesoramiento financiero.' : 'Tutor sin IA generativa: responde con la biblioteca y las calculadoras de Quantum Desk. ' + (hasBackend ? (s.user ? 'La IA no está disponible ahora mismo.' : 'Inicia sesión para usar la IA.') : 'La IA se activa al conectar el servidor.')}</p>
      <div className="flex-1 space-y-6" aria-live="polite">
        {!msgs.length && <div className="py-6"><Mark size={52} /><h2 className="mt-4 text-xl">Pregunta sobre cualquier concepto o cálculo</h2><div className="mt-4 grid gap-2 sm:grid-cols-2">{IDEAS.map((t) => <button key={t} type="button" onClick={() => void send(t)} className="rounded-md border px-4 py-3 text-left text-sm text-soft hover:border-edge hover:text-fg">{t}</button>)}</div></div>}
        {msgs.map((m, i) => m.role === 'user' ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-lg bg-raised px-4 py-3 text-[15px]">{m.image && <img src={m.image} alt="Imagen adjunta" className="mb-2 max-h-64 rounded-md" />}{m.text}</div> : <div key={i}><Markdown text={m.text} />{m.links && m.links.length > 0 && <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{m.links.map((l) => <Link key={l.href} to={l.href} className="text-bluelift hover:underline">{l.title}</Link>)}</p>}</div>)}
        {busy && msgs.at(-1)?.role === 'user' && <p role="status" className="flex items-center gap-2 text-sm text-mute"><Mark size={20} className="animate-pulse" />Pensando…</p>}
        <div ref={end} />
      </div>
      <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] mt-6 bg-ink pt-2 pb-3 lg:bottom-0">
        <div className="mb-2 flex flex-wrap items-center gap-2"><Select label="Tema de práctica" hideLabel value={topic} onChange={(e) => setTopic(e.target.value)} className="w-48"><option value="">Cualquier tema</option>{concepts.map((c) => <option key={c} value={c}>{CONCEPT_NAMES[c]}{weak.includes(c) ? ' (repasar)' : ''}</option>)}</Select><Button size="sm" variant="outline" onClick={() => practice()}>Crear ejercicio</Button></div>
        <form onSubmit={(e) => { e.preventDefault(); void send() }} className="rounded-lg border border-edge bg-panel p-2 focus-within:border-blue">
          {img && <div className="relative mb-2 w-fit"><img src={img} alt="Imagen para enviar" className="h-20 rounded-md" /><button type="button" aria-label="Quitar imagen" onClick={() => { setImg(null); setCtx('') }} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-raised"><X className="size-3.5" /></button></div>}
          <div className="flex items-end gap-1"><input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = '' }} /><IconButton label="Adjuntar imagen de un gráfico" onClick={() => file.current?.click()}><ImagePlus className="size-5" /></IconButton><textarea aria-label="Tu pregunta" rows={1} value={text} maxLength={6000} placeholder="Escribe tu pregunta" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} className="field-sizing-content max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 outline-none" />{busy && cloud ? <IconButton label="Detener" onClick={() => { abort.current?.abort(); setBusy(false) }}><Square className="size-4" /></IconButton> : <button type="submit" aria-label="Enviar" disabled={busy || (!text.trim() && !img)} className="grid size-9 place-items-center rounded-md bg-blue text-white disabled:opacity-40"><SendHorizontal className="size-4" /></button>}</div>
        </form>
      </div>
      <Modal open={hist} onClose={() => setHist(false)} title="Conversaciones">{chats.length ? <ul className="divide-y">{chats.map((c) => <li key={c.id} className="flex items-center gap-2 py-2"><button type="button" className="min-w-0 flex-1 truncate text-left text-sm hover:text-bluelift" onClick={() => { abort.current?.abort(); setId(c.id); setMsgs(c.data.messages); setHist(false) }}>{c.data.title}</button><IconButton label={`Borrar ${c.data.title}`} onClick={() => { dropDoc('ai_conversations', c.id); if (c.id === id) { setId(uid()); setMsgs([]) } }}><Trash2 className="size-4" /></IconButton></li>)}</ul> : <p className="text-sm text-soft">Todavía no hay conversaciones guardadas.</p>}</Modal>
      <Modal wide open={!!ex} onClose={() => setEx(null)} title={ex ? (CONCEPT_NAMES[ex.concept] ?? 'Práctica') : ''}>{ex && <><ExerciseView key={ex.ref + ex.seed} ex={ex} nextLabel="Otro ejercicio" onAnswer={(answer, _ok, ms) => submit({ type: 'exercise', ref: ex.ref, seed: ex.seed, diff: difficultyFor(s.progress, ex.concept), answer, ms })} onNext={() => practice(ex.concept)} />{LIBRARY.some((l) => `g:${l.drill}` === ex.ref) && <p className="mt-4 text-sm"><Link to={`/biblioteca/${LIBRARY.find((l) => `g:${l.drill}` === ex.ref)!.id}`} className="text-bluelift hover:underline">Leer la teoría</Link></p>}</>}</Modal>
    </div>
  )
}
