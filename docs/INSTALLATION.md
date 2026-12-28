# Instalación

Necesitas Node 22 o posterior.

```
npm install
npm run dev        # plataforma en http://localhost:5173
npm run dev:web    # web en http://localhost:5174
```

La plataforma funciona así, en modo local. Para activar cuentas, ranking e IA, copia `.env.example` como `.env.local`, complétalo y sigue [DEPLOYMENT.md](DEPLOYMENT.md).

| Comando | Qué hace |
|---|---|
| `npm run check` | Lint, tipos, pruebas y compilación |
| `npm test` | Pruebas unitarias y de seguridad de la base de datos (usa PGlite, no necesita Postgres) |
| `npm run test:e2e` | Flujos completos en el navegador. En Windows usa Edge; en otros sistemas, antes `npx playwright install chromium` |
| `npm run assets` | Regenera iconos y logotipos desde `assets/` |
