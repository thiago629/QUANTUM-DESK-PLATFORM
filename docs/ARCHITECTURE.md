# Arquitectura

```
apps/platform   PWA (React + Vite) y funciones de servidor
apps/website    Web oficial, prerenderizada
packages/engines  Gráficos, dibujo, indicadores, cálculo, ejercicios, aprendizaje, simulación y tutor local
packages/content  Las 10 etapas, la biblioteca y las misiones
packages/shared   Tipos, activos, planes y utilidades
packages/ui       Sistema de diseño, gráfico y vista de ejercicio
supabase          Migraciones, pruebas de seguridad y alta del propietario
```

## Primero en el dispositivo
Todo se guarda antes en IndexedDB, así que la app funciona sin conexión y sin cuenta. Con cuenta, se sincroniza de dos maneras:

- **Aprendizaje**: el cliente envía eventos (respuestas) a `/api/progress`. El servidor los vuelve a corregir con el mismo código y decide la XP. El cliente nunca envía puntos.
- **Documentos** (gráficos, simulador, diario, conversaciones): van directos a Supabase, protegidos por seguridad de filas. Gana la edición más reciente.

## Ejercicios reproducibles
Un ejercicio se define con una referencia y una semilla. El servidor regenera el mismo gráfico y corrige la respuesta, incluidos los dibujos.

## Motor de gráficos
`chart.ts` pinta en un canvas. Los dibujos se guardan en precio y tiempo, no en píxeles, así que se conservan al cambiar de temporalidad o de pantalla.

## Datos de mercado
`DataEngine` elige el proveedor: Binance (API pública) para criptomonedas y un generador reproducible para el resto. Cada respuesta indica su origen y la interfaz lo muestra. Para añadir un proveedor, implementa `MarketDataProvider`.

## Intelligence
`/api/ai` añade conceptos de la biblioteca, aplica límites por persona y transmite la respuesta. Sin IA, sin conexión o sin cuenta contesta el tutor local.

## Despliegue
Dos proyectos de Vercel sobre el mismo repositorio. La plataforma genera su salida con `server/build-output.mjs`.
