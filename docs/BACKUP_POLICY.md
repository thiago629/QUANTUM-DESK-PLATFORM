# Copias de seguridad

**Estado: preparado, sin activar.** El flujo `backup.yml` está escrito, pero no se ha ejecutado contra un proyecto real de Supabase.

| | |
|---|---|
| Frecuencia | Diaria, 03:17 UTC |
| Contenido | Esquemas `public` y `auth` |
| Cifrado | AES-256 con una frase que solo tú conoces |
| Conservación | 30 días |
| Prueba | Cada copia se restaura en una base vacía y se comparan los recuentos |
| Pérdida máxima | 24 horas |

## Activar
1. **Haz privado el repositorio** o cambia el destino. En un repositorio público, cualquiera con cuenta de GitHub puede descargar los artefactos, por eso el flujo se niega a guardar copias.
2. En GitHub, **Settings, Secrets and variables, Actions**, crea `SUPABASE_DB_URL` y `BACKUP_PASSPHRASE`.
3. Guarda la frase también fuera de GitHub. Sin ella no se puede abrir ninguna copia.
4. Lanza el flujo a mano y revisa el resultado.

Los planes de pago de Supabase incluyen además copias diarias propias.

## Restaurar
```
gpg --decrypt qd-AAAA-MM-DD.dump.gpg > qd.dump
pg_restore --no-owner --no-privileges --data-only --disable-triggers --dbname "URL_DEL_PROYECTO_NUEVO" qd.dump
```
Hazlo sobre un proyecto nuevo con las migraciones ya aplicadas, comprueba los datos y después cambia las variables en Vercel. Haz un simulacro cada trimestre.
