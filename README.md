# Postype — Sistema Pos-Type

Funil que entra **depois do Typebot**: tela "tempo esgotou" -> video chamada -> pagina de vendas,
com tracking completo de cada etapa. Resolve o ponto cego entre o typebot e a venda.

## Fluxo do lead

```
Anuncio -> Typebot -> [interrompido] -> /f/{slug}
   -> tela "tempo esgotou" (2-3s)
   -> chamada de video (aceitar / recusar)
   -> video pre-gravado da modelo
   -> pagina de vendas (VIP / Basico + downsell no voltar)
```

Tudo em uma URL so, sem redirect — cada lead e costurado por `session_id`.

## Eventos rastreados

`view`, `call_ring`, `call_accept`, `call_decline`, `call_complete`,
`call_hangup` (com segundos), `offer_view`, `offer_back`, `downsell_view`,
`click` (alvo: vip / basico / downsell).

## Rodar local

```
npm install
copy .env.example .env   (preencha ADMIN_USER, ADMIN_PASS, SESSION_SECRET)
npm start
```

- Painel:  http://localhost:3000/auth/login
- Funil:   http://localhost:3000/f/{slug}

## Deploy no EasyPanel

1. Suba o repositorio no GitHub.
2. EasyPanel -> nova App -> conecte ao repositorio (build pelo Dockerfile).
3. Variaveis de ambiente (somente no painel, nunca no codigo):
   - `ADMIN_USER`, `ADMIN_PASS`
   - `SESSION_SECRET` (string aleatoria longa)
   - `DATA_DIR=/app/data`
4. Volume: monte `/app/data` para persistir o banco SQLite.
5. Porta: `3000`. Depois aponte o dominio.

## Stack

Node + Express + EJS + SQLite (better-sqlite3) + express-session.
