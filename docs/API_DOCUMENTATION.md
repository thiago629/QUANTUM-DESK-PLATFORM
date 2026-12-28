# API

Todas las respuestas son JSON salvo la de IA. Los errores tienen la forma `{ "error": "mensaje" }`. Las rutas POST exigen `Authorization: Bearer <token de Supabase>` y el mismo origen.

## `GET /api/health`
Pública. `{ status, database, databaseMs, ai, version }`. Devuelve 503 si la base de datos falla.

## `POST /api/progress`
```json
{ "tz": "Europe/Madrid", "events": [{ "id": "uuid", "at": 0, "type": "exercise", "ref": "g:soporte", "seed": 1, "diff": 1, "answer": {}, "ms": 4000 }] }
```
Hasta 50 eventos: `exercise`, `lesson`, `exam` o `challenge`. Devuelve `{ state, rejected }`. Repetir un evento no suma dos veces. Límite: 60 por minuto.

## `POST /api/ai`
```json
{ "messages": [{ "role": "user", "text": "…", "image": "data:image/png;base64,…" }], "context": "datos del gráfico" }
```
Devuelve texto en streaming. Límites: 8 por minuto y el cupo diario del plan.

| Código | Significado |
|---|---|
| 400 | Petición no válida |
| 401 | Falta la sesión o ha caducado |
| 403 | Cuenta suspendida u origen distinto |
| 409 | Otra sincronización en curso |
| 413 | Demasiado grande |
| 429 | Límite alcanzado |
| 503 | Servicio sin configurar |

## Funciones de base de datos
Con sesión: `heartbeat`, `leaderboard`, `my_rank`, `public_profile`, `friend_add`, `friend_remove`, `friend_list`, `report_user`, `log_client_error`, `delete_my_account`.
Solo propietario: `owner_enter`, `owner_metrics`, `owner_growth`, `owner_users`, `owner_user_detail`, `owner_live`, `owner_set_status`, `owner_set_excluded`, `owner_issues`, `owner_resolve`, `owner_audit`, `owner_set_setting`.
Solo servidor: `record_progress`, `consume_quota`, `close_leaderboard_period`.
