# MangaHub Proxy

Proxy CORS para a API da MangaDex. Resolve o erro **403 Bot challenge** no WebView do Android.

## Deploy no Railway (grátis)

```bash
# 1. Entre na pasta do proxy
cd proxy

# 2. Instale dependências
npm install

# 3. Deploy no Railway
railway login
railway init
railway up
```

Ou conecte o GitHub no [Railway.app](https://railway.app) e aponte para esta pasta.

## Variáveis de ambiente

| Variável | Valor | Obrigatório |
|---|---|---|
| `PORT` | `3000` | Não |
| `REDIS_URL` | `redis://...` | Não (cache opcional) |

## Como usar

```
GET /api/mangadex/manga?limit=12&offset=0
GET /api/mangadex/chapter?limit=12
GET /health
```

Exemplo completo: `https://SEU-PROXY.railway.app/api/mangadex/manga?limit=12`

## Arquivos

- `server.js` - Servidor Express com proxy + cache Redis + retry
- `package.json` - Dependências (express, ioredis)
