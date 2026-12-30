import type { APIRequestContext } from '@playwright/test';
import { inativarConvenio } from '../api/convenios.ts';
import type { Rastreador } from './rastreador.ts';

export function rastrearConvenio(rastreador: Rastreador, api: APIRequestContext, id: string): void {
  rastreador.registrar('convenio', id, async () => {
    await inativarConvenio(api, id);
    return 'inativado';
  });
}
