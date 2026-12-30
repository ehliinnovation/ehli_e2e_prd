import type { APIRequestContext } from '@playwright/test';
import { exigirSucesso, obterJson, type Pagina } from './cliente.ts';

export interface Profissional {
  id: string;
  nome: string;
  cpf: string | null;
  sexo: string | null;
  nascimento: string | null;
  isAtivo: boolean;
  [campo: string]: unknown;
}

export async function criarProfissional(
  api: APIRequestContext,
  dados: { nome: string; cpf: string },
): Promise<string> {
  const resposta = await exigirSucesso(
    await api.post('profissionais', {
      data: { ...dados, sexo: 'M', isAtivo: true, pais: 'Brasil', corAgenda: '#3b82f6' },
    }),
    'POST profissionais',
  );
  const { id } = (await resposta.json()) as { id: string };
  return id;
}

export async function vincularUnidade(api: APIRequestContext, id: string, unidadeId: number): Promise<void> {
  const caminho = `profissionais/${id}/unidades`;
  const data = { unidades: [{ unidadeId, isPrincipal: true }] };
  await exigirSucesso(await api.put(caminho, { data }), `PUT ${caminho}`);
}

export function obterProfissional(api: APIRequestContext, id: string): Promise<Profissional> {
  return obterJson<Profissional>(api, `profissionais/${id}`);
}

export function unidadesDoProfissional(
  api: APIRequestContext,
  id: string,
): Promise<{ unidadeId: number; isAtivo: boolean }[]> {
  return obterJson(api, `profissionais/${id}/unidades`);
}

export async function buscarProfissionais(api: APIRequestContext, search: string): Promise<Profissional[]> {
  const pagina = await obterJson<Pagina<Profissional>>(api, 'profissionais', {
    search,
    pageNumber: 1,
    pageSize: 10,
  });
  return pagina.items;
}

/** A API não oferece DELETE para profissional: inativar é o caminho oficial. */
export async function inativarProfissional(api: APIRequestContext, id: string): Promise<void> {
  const caminho = `profissionais/${id}/situacao`;
  await exigirSucesso(await api.patch(caminho, { data: { isAtivo: false } }), `PATCH ${caminho}`);
}
