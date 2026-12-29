# ehli_e2e_prd

Testes end-to-end da Ehli com Playwright. Escopo e regras: [spec](spec-projeto-playwright-e2e.md).

## Como rodar

Requer Node 22.12+, a API do back e o front no ar. No Docker local: front em `:3100` e API em `:8080` (ajuste o `.env`).

A sessão é criada uma vez (`tests/sessao.setup.ts`) com o login de demonstração do front, em ambiente de desenvolvimento.

```bash
npm i
npx playwright install chromium
cp .env.example .env   # ajuste BASE_URL e API_URL
npx playwright test
```

- Um teste: `npx playwright test -g "FUNDACAO"`
- Por tag: `npm run e2e:smoke`
- Relatório: `npx playwright show-report`

Testes que alteram dados só rodam em `localhost` ou em hosts listados em `E2E_HOSTS_PERMITIDOS`. Nunca em produção.
