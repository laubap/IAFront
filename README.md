# IAFront

Front React (Vite + MUI) da IAApi.

## Como rodar

1. Suba a IAApi em `http://localhost:5145` (`Start-IAApiComLog.ps1`, no repositório da IAApi).
2. Copie `.env.example` para `.env.local` e defina o cliente, por exemplo `VITE_CLIENTE_ID=PK2` (padrão: `PK7`).
   Se a API estiver em outro endereço, defina também `IAAPI_URL`.
3. `npm install` (só na primeira vez) e `npm run dev`.
4. Abra `http://127.0.0.1:5174`. O Vite repassa `/api` para a IAApi, então o IAFront não depende do CORS
   e pode ficar aberto junto do LiveMonitor (porta 5173).

Antes de entregar: `npm run build` e `npm run lint`.
