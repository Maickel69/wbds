# Wbds Frontend (`wbds-frontend`)

Interfaz web en **React + Vite + TypeScript** para **Wbds · Ají Panca del Perú**, conectada a `wbds-backend` (`/api/v1` y `/uploads`).

## Estructura del código

```text
src/
├── api/          # Cliente HTTP, endpoints tipados, tipos TS y fallback offline
├── components/
│   ├── layout/   # LayoutShell (navbar + footer) y WbdsLogo (SVG)
│   ├── feed/     # ThreadCard y ReportModal compartidos
│   └── publisher/# PublisherModal y AmpayCanvas (pixelador HTML5)
├── context/      # SessionContext (disfraz efímero y modal global)
├── pages/        # Landing, Vestidor, Muro, Hilo, Termómetro, Explorador, Baúl, Tribunal, Admin
├── styles/       # Sistema de estilos oscuro Ají Panca (tokens.css)
└── utils/        # Detección Anti-Doxx y formateo compartido
```

## Desarrollo

```powershell
cd C:\Users\HP\.gemini\antigravity\scratch\wbds-frontend
npm run dev
```
