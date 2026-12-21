# Circuitario

Simulador web de instalaciones eléctricas domiciliarias (Argentina). Leé `docs/ERS.md` antes de cada tarea: los IDs RF-xx, RNF-xx y CA-xx salen de ahí.

- `npm run dev` · `npm test` · `npm run build` · `npm run coverage`
- Motor puro en `src/modulos/electricidad/motor/` (sin React ni DOM, RNF-06 lo verifica una prueba).
- Editor genérico en `src/editor/`; solo conoce el contrato de `src/modulos/tipos.ts`.
- Textos de interfaz en `src/textos.ts`. Interfaz en español rioplatense.
- React Flow es la v13: los cambios se aplican con `changes.applyTo(nodes)` (no existe `applyNodeChanges`) y no hay prop `colorMode`.
- No copiar texto ni tablas de la AEA 90364 (RNF-10).
