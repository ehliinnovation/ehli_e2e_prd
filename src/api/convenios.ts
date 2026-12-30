import type { APIRequestContext } from '@playwright/test';
import { exigirSucesso, obterJson, type Pagina } from './cliente.ts';

export interface Convenio {
  id: string;
  nome: string;
  cnpj: string;
  isAtivo: boolean;
  [campo: string]: unknown;
}

export async function criarConvenio(api: APIRequestContext, dados: { nome: string; cnpj: string }): Promise<string> {
  const resposta = await exigirSucesso(
    await api.post('convenios', { data: { ...dados, razaoSocial: '', tipo: 'convenio', isAtivo: true } }),
    'POST convenios',
  );
  const { id } = (await resposta.json()) as { id: string };
  return id;
}

export function obterConvenio(api: APIRequestContext, id: string): Promise<Convenio> {
  return obterJson<Convenio>(api, `convenios/${id}`);
}

export async function buscarConvenios(api: APIRequestContext, search: string): Promise<Convenio[]> {
  const pagina = await obterJson<Pagina<Convenio>>(api, 'convenios', { search, pageNumber: 1, pageSize: 10 });
  return pagina.items;
}

/** A API não oferece DELETE para convênio: inativar é o caminho oficial. */
export async function inativarConvenio(api: APIRequestContext, id: string): Promise<void> {
  const caminho = `convenios/${id}/situacao`;
  await exigirSucesso(await api.patch(caminho, { data: { isAtivo: false } }), `PATCH ${caminho}`);
}
