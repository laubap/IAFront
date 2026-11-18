# IAFront — regras para o Claude

Front React (Vite + MUI) da IAApi (`..\IAApi_RECUPERADO`). Plano do produto: `..\IAApi_RECUPERADO\Docs\PLANO_PRODUTO.md`.

## Regras
- Responder sempre em português do Brasil.
- Tarefas pequenas: uma por vez, com o escopo combinado. Fora do escopo, só anotar.
- Antes de criar componente, rota, chamada ou tipo, procurar o que já existe (`src/services/api.ts`, `src/contexts/ClienteContext.tsx`, `src/components/`). Não criar uma segunda versão em paralelo.
- Nunca fazer commit nem push sem aprovação explícita.
- Toda chamada à API passa por `api` (`src/services/api.ts`, base `/api` via proxy do Vite). O cliente vem de `useCliente()`, nunca escrito no código.
- Telas que gravam (cadastrar tag, treinar perfil) mudam a detecção: não acionar durante testes sem autorização.

## Como rodar
- IAApi em `http://localhost:5145` (`Start-IAApiComLog.ps1`).
- `.env.local` com `VITE_CLIENTE_ID=PK2` (padrão: PK7).
- `npm run dev` abre em `http://127.0.0.1:5174` (o LiveMonitor usa 5173).
- Antes de entregar: `npm run build` e `npm run lint`.
