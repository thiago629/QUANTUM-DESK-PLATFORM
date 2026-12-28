# Respuesta a incidentes

1. **Detectar**: aviso de disponibilidad de GitHub, incidencias del Owner Center, registros de Vercel y Supabase.
2. **Contener**, según el caso:
   - Despliegue defectuoso: *Instant Rollback* en Vercel.
   - IA con abuso o coste anómalo: apágala en Owner Center, Sistema. La app sigue con el tutor local.
   - Cuenta comprometida o con trampas: suspéndela o exclúyela del ranking.
   - Clave filtrada: revócala en su panel, crea otra, actualízala en Vercel y vuelve a desplegar. Quitarla del código no basta: sigue en el historial de git.
3. **Investigar**: auditoría del Owner Center, registros y últimos despliegues. Guarda pruebas antes de borrar nada.
4. **Recuperar**: corrige con una prueba que reproduzca el fallo. Si hay pérdida de datos, sigue [BACKUP_POLICY.md](BACKUP_POLICY.md).
5. **Comunicar**: usa el aviso global. Si hay datos personales afectados, el RGPD da 72 horas para notificar a la autoridad de control cuando exista riesgo para las personas.
6. **Aprender**: anota causa, impacto y medidas en una incidencia, sin datos personales.
