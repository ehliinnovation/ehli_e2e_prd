import type { APIRequestContext } from '@playwright/test';
import { exigirSucesso, obterJson, type Pagina } from './cliente.ts';

export interface TipoAtendimento {
  id: string;
  descricao: string;
  descricaoAtendimento: string | null;
  isAtivo: boolean;
  exigeGuia: boolean;
  responsavelFaturamento: 'CLINICA' | 'PROFISSIONAL';
  tiposDocumentoObrigatorios: { id: string; descricao: string }[];
}

export async function criarTipoAtendimento(api: APIRequestContext, descricao: string): Promise<string> {
  const resposta = await exigirSucesso(
    await api.post('tipos-atendimento', {
      data: {
        descricao,
        descricaoAtendimento: null,
        exigeGuia: true,
        idsTiposDocumentoObrigatorios: [],
        responsavelFaturamento: 'CLINICA',
        isAtivo: true,
      },
    }),
    'POST tipos-atendimento',
  );
  const { id } = (await resposta.json()) as { id: string };
  return id;
}

export function obterTipoAtendimento(api: APIRequestContext, id: string): Promise<TipoAtendimento> {
  return obterJson<TipoAtendimento>(api, `tipos-atendimento/${id}`);
}

export async function buscarTiposAtendimento(api: APIRequestContext, search: string): Promise<TipoAtendimento[]> {
  const pagina = await obterJson<Pagina<TipoAtendimento>>(api, 'tipos-atendimento', {
    search,
    pageNumber: 1,
    pageSize: 20,
  });
  return pagina.items;
}

/** A API não oferece DELETE para tipo de atendimento: inativar é o caminho oficial. */
export async function inativarTipoAtendimento(api: APIRequestContext, id: string): Promise<void> {
  const caminho = `tipos-atendimento/${id}/situacao`;
  await exigirSucesso(await api.patch(caminho, { data: { isAtivo: false } }), `PATCH ${caminho}`);
}
