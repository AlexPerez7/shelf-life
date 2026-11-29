# Deploy

[← Volver al README](../README.md)

## App (GitHub Pages)

- `.github/workflows/deploy.yml` corre los tests, compila y publica en GitHub Pages en cada push a `main`.
- La app vive en la subcarpeta `/shelf-life/` (el workflow pasa `BASE_PATH`).
- `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` son *variables* del repo: Settings → Secrets and variables → Actions → Variables.
- Para probar localmente un build igual: `BASE_PATH=/shelf-life/ npm run build`.

## Edge Functions

- `.github/workflows/functions.yml` publica las funciones en cada push a `main` que toque `supabase/functions/`, o a mano desde Actions → "Deploy de Edge Functions" → Run workflow.
- Necesita dos *secrets* del repo (Settings → Secrets and variables → Actions → Secrets):
  - `SUPABASE_ACCESS_TOKEN`: token personal, de https://supabase.com/dashboard/account/tokens. Alcanza con permiso de Edge Functions en "Read-write" para el proyecto.
  - `SUPABASE_PROJECT_REF`: el id del proyecto, el de la URL del dashboard.
- Sin ellos, el job avisa y termina sin fallar.
- Cuando el token vence, se genera uno nuevo con los mismos permisos y se reemplaza el secret.
- Los secrets de las funciones (`TMDB_API_KEY`, etc.) siguen yendo con `supabase secrets set` (ver [setup](setup.md#4-edge-functions-y-sus-secrets)).

## Mantener activo Supabase

- El plan gratuito pausa el proyecto tras 7 días sin actividad. `.github/workflows/keep-alive.yml` hace una consulta mínima a la API (`items?select=id&limit=1`) cada 3 días con las mismas variables públicas del deploy; también se lanza a mano desde Actions.
- GitHub desactiva los workflows programados si el repo pasa 60 días sin commits.
- Para probarlo a mano: Actions → "Mantener Supabase activo" → Run workflow (o `gh workflow run keep-alive.yml`). Si termina en verde, la API respondió.

### Si el proyecto ya se pausó

- Síntoma: al entrar, la app muestra "NetworkError when attempting to fetch resource" y el dominio del proyecto (`<ref>.supabase.co`) ya no resuelve.
- Solución: en https://supabase.com/dashboard abrir el proyecto y pulsar *Restore project*. Tarda unos minutos y no se pierden datos.
- Un proyecto pausado mucho tiempo se elimina: ahí hay que crear uno nuevo, correr las migraciones (ver [setup](setup.md)) y desplegar las funciones.
