# Base de datos

Postgres en Supabase. El esquema completo está en `supabase/migrations`; esto es el mapa.

| Grupo | Tablas | Quién escribe |
|---|---|---|
| Cuenta | `profiles`, `user_public_profiles`, `user_roles`, `subscriptions`, `account_status_history` | La persona edita su perfil. Rol, plan y estado, solo el servidor |
| Documentos | `user_drawings`, `chart_layouts`, `simulator_accounts`, `simulator_trades`, `journals`, `ai_conversations`, `saved_content` | La propia persona, solo sus filas |
| Progreso | `user_stats`, `exercise_attempts`, `user_progress`, `streaks`, `achievements`, `xp_transactions` | Solo el servidor (`record_progress`) |
| Actividad | `user_activity_events`, `user_presence`, `client_errors`, `api_usage` | Funciones con límites |
| Social | `friendships`, `user_reports`, `leaderboard_seasons`, `leaderboard_snapshots` | Funciones con límites |
| Contenido | `courses`, `modules`, `lessons`, `exercises` | Administración y propietario |
| Control | `admin_audit_logs`, `app_settings` | Funciones del propietario |

## Decisiones
- **El ranking y las analíticas se calculan**, no se guardan por duplicado. Las clasificaciones salen de `xp_transactions`; al cerrar un periodo se archiva en `leaderboard_snapshots`.
- **`user_stats.state`** contiene el progreso completo con un número de versión, para que dos dispositivos no se pisen.
- **Los dibujos** se guardan dentro del gráfico guardado y del espacio de trabajo.
- **Las diez etapas** viven en el código, con pruebas. Las tablas de contenido son para cursos añadidos desde el Owner Center.
- Al borrar una cuenta se borran en cascada todos sus datos.
