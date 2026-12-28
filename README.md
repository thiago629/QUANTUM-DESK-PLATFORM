<p align="center"><img src="apps/website/public/og.png" alt="Quantum Desk" width="640" /></p>

# Quantum Desk

Trading Intelligence & Learning Platform. *Learn. Analyze. Simulate. Evolve.*

Academia con ejercicios que se dibujan sobre el gráfico, laboratorio de análisis, tutor y simulador con dinero virtual. Se instala como aplicación y funciona sin conexión.

[Abrir la aplicación](https://quantum-desk-platform.vercel.app) · [Web oficial](https://quantum-desk-website.vercel.app)

> Quantum Desk es una herramienta educativa y de simulación. No ofrece asesoramiento financiero ni garantiza resultados.

## Empezar
```
npm install
npm run dev
```

## Estado

| Parte | Estado |
|---|---|
| Academia, gráficos, calculadoras, simulador, analítica, biblioteca, retos, progreso | Terminado. Funciona sin servidor |
| PWA, uso sin conexión y web oficial | Terminado |
| Cuentas, sincronización, ranking y Owner Center | Terminado y probado de punta a punta contra un doble local de Supabase con las migraciones reales. **Requiere conectar Supabase**; sin probar contra un proyecto real |
| IA generativa | Código terminado. **Requiere una clave de Anthropic**; sin probar con una clave real. Mientras tanto responde el tutor local |
| Copias de seguridad | Flujo escrito. **Requiere secretos y repositorio privado**; sin ejecutar |
| Pagos | Desactivados a propósito. No hay proveedor integrado |
| Precios reales de divisas, acciones y materias primas | Pendiente: exige un proveedor de datos con licencia. Usan datos de demostración identificados |
| Datos legales del titular | Pendiente: los aporta el propietario |

## Documentación
[Arquitectura](docs/ARCHITECTURE.md) · [Instalación](docs/INSTALLATION.md) · [Despliegue](docs/DEPLOYMENT.md) · [Base de datos](docs/DATABASE.md) · [Seguridad](docs/SECURITY.md) · [Copias](docs/BACKUP_POLICY.md) · [API](docs/API_DOCUMENTATION.md) · [Incidentes](docs/INCIDENT_RESPONSE.md) · [Contribuir](CONTRIBUTING.md) · [Cambios](CHANGELOG.md)

El código es público, pero no se concede licencia de uso sobre la marca, el logotipo ni la mascota.
