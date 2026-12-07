# Wbds Backend (NestJS + TypeORM + MySQL 8)

API REST modular para los **10 módulos de Wbds** con escudo anti-doxxing server-side, sesiones efímeras sin IP, *El Termómetro*, Tribunal Comunitario y Backoffice Admin.

## Configuración rápida

1. Carga la base de datos ejecutando `../Base de datos/schema.sql` y `../Base de datos/seed.sql` en MySQL 8 (o levanta MySQL con `docker compose up -d`).
2. Copia `.env.example` a `.env` y ajusta `DB_PASSWORD` / `DB_PORT` según tu MySQL local.
3. Instala e inicia el servidor:

```powershell
npm install
npm run build
npm run start:dev
```

* API base: `http://localhost:3000/api/v1`
* Documentación Swagger: `http://localhost:3000/docs`
* Pruebas unitarias: `npm test`
