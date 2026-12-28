# Despliegue

## 1. Supabase
1. Crea un proyecto en [supabase.com](https://supabase.com/dashboard), en una región europea.
2. En **SQL Editor**, ejecuta en orden los tres archivos de `supabase/migrations`.
3. En **Authentication, URL Configuration**, pon la dirección de la plataforma como *Site URL* y añade `https://TU-PLATAFORMA/**` a las redirecciones.
4. En **Authentication**, exige confirmar el correo, pon 10 caracteres como mínimo de contraseña y activa la protección contra contraseñas filtradas si tu plan la incluye.
5. Configura un servidor SMTP propio: el correo incluido tiene un límite muy bajo.
6. En **Integrations, Cron**, programa el cierre de temporadas del ranking:
   ```sql
   select cron.schedule('ranking-semanal', '5 0 * * 1', $$select public.close_leaderboard_period('weekly')$$);
   select cron.schedule('ranking-mensual', '10 0 1 * *', $$select public.close_leaderboard_period('monthly')$$);
   ```

## 2. Vercel
Dos proyectos conectados a este repositorio. Opciones de compilación: las del repositorio.

| Proyecto | Root Directory | Framework |
|---|---|---|
| Plataforma | `apps/platform` | Other |
| Web oficial | `apps/website` | Other |

Publicado en https://quantum-desk-platform.vercel.app y https://quantum-desk-website.vercel.app. Las direcciones que terminan en `-thiago629.vercel.app` y las vistas previas piden iniciar sesión en Vercel. Cada subida a `main` publica en producción.

Variables de la **plataforma**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secreta), `ANTHROPIC_API_KEY` (secreta), `VITE_WEBSITE_URL`.
Variables de la **web**: `VITE_PLATFORM_URL`, `VITE_WEBSITE_URL`, `VITE_LEGAL_OWNER`, `VITE_CONTACT_EMAIL`.

Las variables `VITE_` se incorporan al compilar: tras cambiarlas, vuelve a desplegar. Usa un proyecto de Supabase distinto para las vistas previas.

## 3. Propietario
1. Regístrate en la plataforma y confirma el correo.
2. Pon tu correo en `supabase/provision_owner.sql` y ejecútalo en el SQL Editor. No guardes ese cambio en git.
3. Vuelve a entrar y activa la verificación en dos pasos en Ajustes. El Owner Center está en `/owner`.

## 4. Vigilancia y copias
- Variables de GitHub Actions: `PLATFORM_URL` y `WEBSITE_URL`.
- Copias: [BACKUP_POLICY.md](BACKUP_POLICY.md).

## 5. Comprobación
`/api/health` debe indicar `"database":"ok"` y `"ai":"configured"`. Después: registro, una lección, sincronizar en un segundo dispositivo, una pregunta a Intelligence y exportar los datos.

## Volver atrás
En Vercel, abre el despliegue anterior y elige **Instant Rollback**. Las migraciones no se deshacen solas: corrige con una migración nueva.
