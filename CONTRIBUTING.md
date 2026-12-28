# Contribuir

## Ramas
- `main`: producción. Cada cambio se despliega.
- `develop`: integración. Vercel crea una vista previa.
- `feature/nombre-corto`: sale de `develop` y vuelve con una pull request.

## Antes de abrir una pull request
```
npm run check
npm run test:e2e
```

## Normas
- Los motores (`packages/engines`) no dependen de React ni del navegador, salvo `chart.ts`.
- La puntuación se cambia solo en `scoreEvent`: la usan el cliente y el servidor.
- Un cambio de base de datos es una migración nueva. No se editan las ya aplicadas.
- Toda función SQL nueva necesita un `grant execute` explícito. Por defecto nadie puede ejecutarla.
- Verde y rojo se reservan para el mercado. En el aprendizaje, cian es correcto y ámbar es repasar.
- Los datos simulados se identifican siempre en pantalla.
- Commits en presente y con tipo: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
