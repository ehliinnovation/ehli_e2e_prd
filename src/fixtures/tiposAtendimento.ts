import type { APIRequestContext } from '@playwright/test';
import { inativarTipoAtendimento } from '../api/tiposAtendimento.ts';
import type { Rastreador } from './rastreador.ts';

export function rastrearTipoAtendimento(rastreador: Rastreador, api: APIRequestContext, id: string): void {
  rastreador.registrar('tipo-atendimento', id, async () => {
    await inativarTipoAtendimento(api, id);
    return 'inativado';
  });
}
