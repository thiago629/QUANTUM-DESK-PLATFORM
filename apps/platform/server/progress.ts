import { CURRICULUM } from '@qd/content'
import { earnedBadges, stageDone, streakOf, type Progress } from '@qd/engines'
import { dayKey } from '@qd/shared'
import { admin, body, handler, HttpError, json, quota, requireUser } from './lib'
import { processEvents } from './score'
const validTz = (tz: unknown): string => { try { new Intl.DateTimeFormat('es', { timeZone: String(tz) }); return String(tz) } catch { return 'UTC' } }
export default handler('POST', async (req) => {
  const db = admin(), user = await requireUser(req, db)
  await quota(db, user, 'progress', 60, 60)
  const { events, tz: rawTz } = await body<{ events: { id?: unknown }[]; tz: string }>(req, 600_000), tz = validTz(rawTz)
  if (!Array.isArray(events) || events.length > 50) throw new HttpError(400, 'La petición no es válida.')
  for (let attempt = 0; attempt < 4; attempt++) {
    const ids = events.map((e) => String(e?.id)).filter((x) => /^[0-9a-f-]{36}$/i.test(x))
    const [stats, done, trades] = await Promise.all([db.from('user_stats').select('version,state').eq('user_id', user).single(), db.from('exercise_attempts').select('id').eq('user_id', user).in('id', ids), db.from('simulator_trades').select('id', { count: 'exact', head: true }).eq('user_id', user).eq('deleted', false)])
    if (stats.error) throw stats.error; if (done.error) throw done.error
    const seen = new Set(done.data.map((r) => r.id)), { state, rows, rejected } = processEvents(stats.data.state as Progress | null, events.filter((e) => !seen.has(e?.id)), tz)
    if (!rows.length) return json({ state, rejected })
    const stages = CURRICULUM.filter((s) => stageDone(state, s)).length
    const badges = earnedBadges({ xp: state.xp, streak: streakOf(state.days, dayKey(Date.now(), tz)).best, lessons: Object.keys(state.lessons).length, exams: Object.values(state.exams).filter((x) => x >= 0.8).length, correct: state.correct, drawings: state.drawings, trades: trades.count ?? 0, stagesDone: stages, challenges: state.challenges })
    const { data, error } = await db.rpc('record_progress', { p_user: user, p_version: stats.data.version, p_state: state, p_stats: { stage: Math.min(10, stages + 1), correct: state.correct, wrong: state.wrong, seconds: Object.values(state.seconds).reduce((a, b) => a + b, 0) }, p_events: rows, p_badges: badges })
    if (error) { if (error.message.includes('account_suspended')) throw new HttpError(403, 'Tu cuenta está suspendida.'); throw error }
    if (data) return json({ state, rejected })
  }
  throw new HttpError(409, 'Hay otra sincronización en curso. Se reintentará sola.')
})
