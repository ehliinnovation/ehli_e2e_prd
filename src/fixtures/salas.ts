import type { APIRequestContext } from '@playwright/test';
import { excluirSala } from '../api/salas.ts';
import type { Rastreador } from './rastreador.ts';

export function rastrearSala(rastreador: Rastreador, api: APIRequestContext, id: string): void {
  rastreador.registrar('sala', id, async () => {
    await excluirSala(api, id);
    return 'removido';
  });
}
