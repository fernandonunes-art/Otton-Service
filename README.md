# Otton Automation — Gestão de Documentos, OS, Logística e Financeiro

Aplicação full-stack (React 19 + Vite + Express + TypeScript) para gestão de Ordens de Serviço (OS), orçamentos logísticos com Google Maps, geração de contratos/termos aditivos (com suporte a Gemini AI e fallback local) e controle de Livro-Caixa.

## Variáveis de Ambiente

Copie `.env.example` para `.env` e configure:

| Variável | Uso | Onde é usada |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Geração de contratos, adendos e assistente com Gemini AI | Servidor (opcional — possui fallback local) |
| `GOOGLE_MAPS_PLATFORM_KEY` | Autocomplete de endereços e Distance Matrix em tempo real | Build do frontend (opcional — possui modo simulação) |
| `APP_URL` | URL pública da aplicação | Servidor |
| `PORT` | Porta HTTP (padrão `3000`; definida automaticamente no Render) | Servidor |
| `DATA_DIR` | Diretório onde o `db.json` é gravado (padrão: raiz do projeto) | Servidor |
| `UPLOADS_DIR` | Diretório onde anexos de OS são salvos (padrão: `./uploads`) | Servidor |

> **Dica de segurança para Google Maps:** como `GOOGLE_MAPS_PLATFORM_KEY` é embutida no bundle do frontend no momento do build, restrinja a chave por **HTTP referrer** no Google Cloud Console (ex.: `https://seu-app.onrender.com/*`).

## Rodando localmente

```bash
npm install
npm run dev
```

O servidor inicia em `http://localhost:3000`.

### Build de produção

```bash
npm run build
npm start
```

## Deploy no GitHub e Render

### 1. Subindo para o GitHub
Os arquivos `db.json` e o conteúdo de `uploads/` já estão listados no `.gitignore` para evitar versionamento acidental de dados operacionais ou anexos de clientes.

### 2. Deploy no Render
O repositório inclui o arquivo `render.yaml` pronto para deploy como **Web Service**:

- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variables:** configure `NODE_ENV=production` e, se desejar recursos em tempo real, `GEMINI_API_KEY` e `GOOGLE_MAPS_PLATFORM_KEY` (lembrando que alterações em `GOOGLE_MAPS_PLATFORM_KEY` exigem novo build).

### Atenção sobre persistência de dados no Render
Atualmente a aplicação salva registros em `db.json` e arquivos enviados em `uploads/`. No plano gratuito do Render o disco é **efêmero** (reinicializações e novos deploys restauram o estado inicial). Para uso real em produção:
1. Em plano pago do Render, anexe um **Persistent Disk** (ex.: `/var/data`) e defina `DATA_DIR=/var/data` e `UPLOADS_DIR=/var/data/uploads`; **ou**
2. Migre a persistência para um banco de dados gerenciado (PostgreSQL/Firestore) e armazenamento de arquivos em nuvem (S3/R2/Cloud Storage).

## Estrutura Principal

- `server.ts` — API Express, integrações com Gemini AI, persistência em JSON, upload seguro e entrega do frontend em produção.
- `src/App.tsx` — Layout principal, navegação e painel do assistente.
- `src/components/Onboarding.tsx` — Cadastro inicial e termo LGPD.
- `src/components/ServiceOrdersTab.tsx` — Ordens de Serviço e upload de anexos.
- `src/components/LogisticsTab.tsx` — Simulador de rotas/custos, contratos, adendos e exportação em PDF/Word.
- `src/components/FinancialTab.tsx` — Resumo financeiro, gráfico mensal e Livro-Caixa.
- `render.yaml` — Blueprint de deploy para o Render.
