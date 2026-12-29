import type { APIRequestContext } from '@playwright/test';
import { obterJson, type Pagina } from './cliente.ts';

export interface Unidade {
  id: number | string;
  nomeFantasia: string;
}

/** Unidade ativa usada apenas como referência (não é modificada pelos testes). */
export async function unidadeDeReferencia(api: APIRequestContext): Promise<Unidade> {
  const pagina = await obterJson<Pagina<Unidade>>(api, 'unidades', { isAtivo: true, pageNumber: 1, pageSize: 1 });
  const unidade = pagina.items[0];

  if (!unidade) throw new Error('Nenhuma unidade ativa no ambiente: falta o dado de referência.');

  return unidade;
}
