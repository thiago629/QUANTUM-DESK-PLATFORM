# Seguridad

Para avisar de una vulnerabilidad usa **Security, Report a vulnerability** en GitHub. No abras una incidencia pública.

## Principios
- Todas las tablas tienen seguridad por filas. Cada persona solo lee y escribe lo suyo.
- Nadie puede ejecutar una función SQL sin un permiso explícito.
- La XP, las insignias y el ranking se calculan en el servidor. Hay claves únicas por logro y topes diarios.
- El rol OWNER solo se concede desde el SQL Editor. Ni el registro, ni el perfil, ni ninguna petición del navegador pueden cambiar un rol. Ocultar `/owner` es comodidad; la barrera está en cada función.
- El Owner Center exige el segundo factor cuando la cuenta lo tiene, y registra cada acceso y cada acción. La auditoría no se puede editar.
- Los perfiles públicos no incluyen correo, nombre ni identificador.
- `SUPABASE_SERVICE_ROLE_KEY` y `ANTHROPIC_API_KEY` solo existen en el servidor.
- CSP estricta, HSTS, sin marcos y permisos del navegador desactivados.
- La IA tiene límite por minuto y por día. El contenido adjunto se trata como datos, no como instrucciones, y las respuestas se pintan sin HTML.

`supabase/tests/security.test.ts` comprueba estas barreras contra un Postgres real, incluidos los intentos de darse un rol, sumarse XP o leer datos ajenos.

## Límites conocidos
- La `anon key` de Supabase es pública por diseño. La protección es la seguridad por filas.
- El modo local guarda los datos sin cifrar en el navegador.
- Las respuestas correctas se calculan también en el cliente, para funcionar sin conexión. Alguien con conocimientos puede automatizarlas; los topes y la exclusión manual limitan el daño.
- El propietario debería tener siempre el segundo factor. La app lo avisa, pero no bloquea el primer acceso para poder activarlo.
- No se ha hecho una auditoría externa.

## Si se filtra una clave
Sigue [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md).
