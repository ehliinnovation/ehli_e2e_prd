import type { APIRequestContext } from '@playwright/test';
import { exigirSucesso, obterJson, type Pagina } from './cliente.ts';

export interface NovaSala {
  nome: string;
  maxPacientesPorHorario: number;
  isAtivo: boolean;
  idUnidade: number;
}

export interface Sala {
  id: string;
  nome: string;
  isAtivo: boolean;
}

export async function criarSala(api: APIRequestContext, sala: NovaSala): Promise<string> {
  const resposta = await exigirSucesso(await api.post('salas', { data: sala }), 'POST salas');
  const { id } = (await resposta.json()) as { id: string };
  return id;
}

export async function buscarSalas(api: APIRequestContext, search: string): Promise<Sala[]> {
  const pagina = await obterJson<Pagina<Sala>>(api, 'salas', { search, pageNumber: 1, pageSize: 10 });
  return pagina.items;
}

export async function excluirSala(api: APIRequestContext, id: string): Promise<void> {
  await exigirSucesso(await api.delete(`salas/${id}`), `DELETE salas/${id}`);
}

export interface SalaDetalhe extends Sala {
  maxPacientesPorHorario: number;
  unidade: { id: number; nome: string } | null;
}

export function obterSala(api: APIRequestContext, id: string): Promise<SalaDetalhe> {
  return obterJson<SalaDetalhe>(api, `salas/${id}`);
}
