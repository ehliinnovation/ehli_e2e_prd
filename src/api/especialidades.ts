import type { APIRequestContext } from '@playwright/test';
import { exigirSucesso, obterJson, type Pagina } from './cliente.ts';

export interface NovaEspecialidade {
  nome: string;
  codigoCbo: string | null;
  conselho: string | null;
  descricao: string | null;
  isAtivo: boolean;
}

export interface Especialidade extends NovaEspecialidade {
  id: string;
  tipo: 'padrao_tiss' | 'personalizada';
}

export async function criarEspecialidade(api: APIRequestContext, dados: NovaEspecialidade): Promise<string> {
  const resposta = await exigirSucesso(await api.post('especialidades', { data: dados }), 'POST especialidades');
  const { id } = (await resposta.json()) as { id: string };
  return id;
}

export function obterEspecialidade(api: APIRequestContext, id: string): Promise<Especialidade> {
  return obterJson<Especialidade>(api, `especialidades/${id}`);
}

export function buscarEspecialidades(
  api: APIRequestContext,
  params: Record<string, string | number | boolean>,
): Promise<Pagina<Especialidade>> {
  return obterJson<Pagina<Especialidade>>(api, 'especialidades', { pageNumber: 1, pageSize: 20, ...params });
}

/** A API não oferece DELETE para especialidade: inativar é o caminho oficial. */
export async function inativarEspecialidade(api: APIRequestContext, id: string): Promise<void> {
  const caminho = `especialidades/${id}/situacao`;
  await exigirSucesso(await api.patch(caminho, { data: { isAtivo: false } }), `PATCH ${caminho}`);
}
