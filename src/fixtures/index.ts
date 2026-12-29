import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { ambiente } from '../support/ambiente.ts';
import { runId } from '../support/runId.ts';
import { Rastreador } from './rastreador.ts';

interface Fixtures {
  api: APIRequestContext;
  rastreador: Rastreador;
}

export const test = base.extend<Fixtures>({
  api: async ({ playwright }, use) => {
    // A barra final é necessária para os caminhos relativos preservarem o /api.
    const api = await playwright.request.newContext({ baseURL: `${ambiente.apiUrl}/` });
    await use(api);
    await api.dispose();
  },

  // Depende de `api` para que o contexto ainda esteja aberto durante a limpeza.
  rastreador: async ({ api: _api }, use, testInfo) => {
    const rastreador = new Rastreador();
    await use(rastreador);

    const recursos = await rastreador.limparTudo();
    await testInfo.attach('recursos', {
      body: JSON.stringify({ runId, recursos }, null, 2),
      contentType: 'application/json',
    });

    const residuos = recursos.filter((recurso) => recurso.desfecho === 'residuo');

    if (residuos.length > 0) {
      throw new Error(`Limpeza incompleta:\n${residuos.map((r) => `${r.tipo} ${r.id}: ${r.erro}`).join('\n')}`);
    }
  },
});

export { expect };
