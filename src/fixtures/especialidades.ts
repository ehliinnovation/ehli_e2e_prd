import type { APIRequestContext } from '@playwright/test';
import { inativarEspecialidade } from '../api/especialidades.ts';
import type { Rastreador } from './rastreador.ts';

export function rastrearEspecialidade(rastreador: Rastreador, api: APIRequestContext, id: string): void {
  rastreador.registrar('especialidade', id, async () => {
    await inativarEspecialidade(api, id);
    return 'inativado';
  });
}
