import type { APIRequestContext, APIResponse } from '@playwright/test';

/** Falha com método, URL, status e corpo, para o erro ser diagnosticável pelo relatório. */
export async function exigirSucesso(resposta: APIResponse, operacao: string): Promise<APIResponse> {
  if (!resposta.ok()) {
    const corpo = (await resposta.text()).slice(0, 500);
    throw new Error(`${operacao} falhou: HTTP ${resposta.status()} em ${resposta.url()} ${corpo}`);
  }

  return resposta;
}

export async function obterJson<T>(api: APIRequestContext, caminho: string, params?: Record<string, string | number | boolean>): Promise<T> {
  const resposta = await exigirSucesso(await api.get(caminho, { params }), `GET ${caminho}`);
  return (await resposta.json()) as T;
}

export interface Pagina<T> {
  items: T[];
  totalCount: number;
}
