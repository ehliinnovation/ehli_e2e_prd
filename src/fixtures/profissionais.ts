import type { APIRequestContext } from '@playwright/test';
import { inativarProfissional } from '../api/profissionais.ts';
import type { Rastreador } from './rastreador.ts';

export function rastrearProfissional(rastreador: Rastreador, api: APIRequestContext, id: string): void {
  rastreador.registrar('profissional', id, async () => {
    await inativarProfissional(api, id);
    return 'inativado';
  });
}
