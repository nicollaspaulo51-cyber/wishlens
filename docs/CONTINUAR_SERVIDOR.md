# Continuar: servidor do WishLens sempre ligado (endereço fixo)

Peça ao Claude no outro PC: "leia docs/CONTINUAR_SERVIDOR.md e continue".

## Objetivo
Juiz (FastAPI + CLIP) sempre no ar, sem depender de nenhum PC ligado e com URL que não muda.
App: versão web no Vercel e celular pelo Expo Go via EAS Update (link fixo).

## Decidido
- Juiz: **Google Cloud Run**, região `southamerica-east1`, conta pessoal (CPF) do Nicollas.
  - Descartados: Hugging Face (Docker Space agora exige PRO), Oracle Always Free (cadastro BR só "Corporate"/CNPJ).
  - Build a partir de `servidor/space/Dockerfile` (já usa `$PORT`). Memória ~2 GiB, CPU 1–2.
  - Aceito: com 0 instâncias mínimas, a primeira foto após um tempo parado demora ~30 s.
- Web: Vercel (conta `nicollaspaulo51-cyber`), `app_celular/vercel.json` reescreve tudo para `/index.html`.
- Celular: EAS Update + Expo Go (conta Expo `nickolaus`). APK descartado: exigiria chave paga do Google Maps.
- Banco: Supabase, projeto `qzobtkosxslxovglgavb`.

## Feito
- Servidores e túneis do PC antigo desligados.
- `vercel.json` criado.

## Falta (em ordem)
1. Nicollas: conta Google Cloud (teste gratuito, Individual) + projeto `wishlens`.
2. No PC novo: instalar Google Cloud CLI (`winget install Google.CloudSDK`), `gcloud auth login`,
   `npx vercel login`, `npx eas-cli login` (o próprio Nicollas faz os logins).
3. Nicollas cola a chave **anon** do Supabase em `servidor/.env` (`SUPABASE_KEY=`) e
   `app_celular/.env` (`EXPO_PUBLIC_SUPABASE_KEY=`). Os `.env` não vão para o git: recriar no PC novo
   (modelo: `SUPABASE_URL=https://qzobtkosxslxovglgavb.supabase.co`, `EXPO_PUBLIC_SUPABASE_URL` igual).
4. Mover chat (`servidor/chat.py`, SQLite) e avisos (`avisos.jsonl`) para o Supabase: o disco do Cloud Run apaga.
5. `gcloud run deploy` do juiz com `SUPABASE_URL`/`SUPABASE_KEY` como variáveis; conferir `/saude` com `"banco":"supabase"`.
6. `EXPO_PUBLIC_SERVIDOR_URL=<url .run.app>` → `expo export -p web` → `vercel deploy --prod`; `eas update` para o Expo Go.
7. Testar: criar conta, foto, reiniciar o juiz, pontos continuam.

## Pergunta em aberto
Só CLIP como juiz (grátis) ou um 2º juiz de visão por API externa (`VISAO_URL`)? Ainda sem resposta.
