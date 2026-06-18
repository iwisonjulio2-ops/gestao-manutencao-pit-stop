# Gestao de Manutencao - Pit Stop

Aplicativo web operacional para controle de manutencao Pit Stop, com dashboard, pendencias, NPS, regras de soma e geracao de PNG para compartilhamento.

## Rodar localmente

```bash
npm install
npm run web:preview
```

Abra:

```text
http://127.0.0.1:5173
```

## Build web

```bash
npm run web:build
```

A pasta final sera `dist`.

## Variaveis de ambiente

Configure no Vercel:

```text
SUPABASE_URL
SUPABASE_ANON_KEY
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY
```

## Deploy Vercel

Build command:

```bash
npm run web:build
```

Output directory:

```text
dist
```
