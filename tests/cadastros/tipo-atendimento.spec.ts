// Matriz aplicável (spec §6):
//   C1 lista com busca (paginação fora: exigiria mais de 10 registros que não podem ser excluídos)
//   C2, C3, C6 criação e edição pela tela | C4 nome obrigatório
//   C5 descrição única por empresa, sem diferenciar maiúsculas (backend-spec-tipo-atendimento)
//   C7 só inativar/reativar (não há exclusão) | C8 "Voltar" sai sem gravar
// Resíduo: sem DELETE na API, os registros E2E ficam inativos (docs/limitacoes-api.md).
import type { APIRequestContext } from '@playwright/test';
import { buscarTiposAtendimento, criarTipoAtendimento, obterTipoAtendimento } from '../../src/api/tiposAtendimento.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import type { Rastreador } from '../../src/fixtures/rastreador.ts';
import { rastrearTipoAtendimento } from '../../src/fixtures/tiposAtendimento.ts';
import { TipoAtendimentoPage } from '../../src/pages/TipoAtendimentoPage.ts';

/** Pré-condição por API. */
async function tipoExistente(api: APIRequestContext, rastreador: Rastreador, descricao: string) {
  const id = await criarTipoAtendimento(api, descricao);
  rastrearTipoAtendimento(rastreador, api, id);
  return id;
}

test.describe('Cadastro · Tipo de atendimento', { tag: '@cadastro' }, () => {
  test('TAT-C1 · lista e pesquisa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C1');
    await tipoExistente(api, rastreador, nome);
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirLista();
    await tipo.pesquisar(nome);
    await expect(tipo.linha(nome)).toContainText('Ativo');
    await expect(page.getByText('1–1 de 1')).toBeVisible();
  });

  test('TAT-C2 · cria com o obrigatório e aparece na lista', { tag: '@smoke' }, async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C2');
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirNovo();
    await tipo.nome().fill(nome);
    const id = await tipo.criar();
    rastrearTipoAtendimento(rastreador, api, id);

    await tipo.pesquisar(nome);
    await expect(tipo.linha(nome)).toContainText('Ativo');
    expect(await obterTipoAtendimento(api, id)).toMatchObject({
      descricao: nome,
      isAtivo: true,
      exigeGuia: true,
      responsavelFaturamento: 'CLINICA',
    });
  });

  test('TAT-C3 · cria com todos os campos e reabre', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C3');
    // Tipo de documento já existente no ambiente: usado só como referência.
    const documento = 'Atestado Médico';
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirNovo();
    await tipo.nome().fill(nome);
    await tipo.descricao().fill('Descrição exibida ao paciente');
    await tipo.exigeGuia().uncheck();
    await tipo.documentos().fill(documento);
    await page.getByRole('option', { name: documento, exact: true }).click();
    await tipo.documentos().press('Escape');
    await tipo.faturamento().click();
    await page.getByRole('option', { name: 'Profissional', exact: true }).click();
    await tipo.ativo().uncheck();
    const id = await tipo.criar();
    rastrearTipoAtendimento(rastreador, api, id);

    await tipo.abrirEdicao(id);
    await expect(tipo.nome()).toHaveValue(nome);
    await expect(tipo.descricao()).toHaveValue('Descrição exibida ao paciente');
    await expect(tipo.exigeGuia()).not.toBeChecked();
    await expect(page.getByRole('button', { name: documento })).toBeVisible();
    await expect(tipo.faturamento()).toHaveText('Profissional');
    await expect(tipo.ativo()).not.toBeChecked();
    const salvo = await obterTipoAtendimento(api, id);
    expect(salvo).toMatchObject({
      descricao: nome,
      descricaoAtendimento: 'Descrição exibida ao paciente',
      exigeGuia: false,
      responsavelFaturamento: 'PROFISSIONAL',
      isAtivo: false,
    });
    expect(salvo.tiposDocumentoObrigatorios.map((d) => d.descricao)).toEqual([documento]);
  });

  test('TAT-C4 · não cria sem nome', async ({ page }) => {
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirNovo();
    await page.getByRole('button', { name: 'Criar Tipo de Atendimento' }).click();

    await expect(page.getByText('Tipo de Atendimento obrigatório')).toBeVisible();
    await expect(page).toHaveURL(/\/gestao-tipos-atendimento\/novo$/);
  });

  test('TAT-C5 · não cria descrição duplicada', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C5');
    await tipoExistente(api, rastreador, nome);
    const tipo = new TipoAtendimentoPage(page);
    // Se o sistema aceitar indevidamente, o registro ainda assim é inativado.
    page.on('response', async (r) => {
      if (r.request().method() === 'POST' && r.url().endsWith('/api/tipos-atendimento') && r.ok()) {
        rastrearTipoAtendimento(rastreador, api, ((await r.json()) as { id: string }).id);
      }
    });

    await tipo.abrirNovo();
    await tipo.nome().fill(nome.toUpperCase());
    await page.getByRole('button', { name: 'Criar Tipo de Atendimento' }).click();

    await expect(page.getByText('Erro ao salvar tipo de atendimento')).toBeVisible();
    expect(await buscarTiposAtendimento(api, nome)).toHaveLength(1);
  });

  test('TAT-C6 · edita e persiste após recarregar', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C6');
    const id = await tipoExistente(api, rastreador, nome);
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirEdicao(id);
    await expect(tipo.nome()).toHaveValue(nome);
    await tipo.nome().fill(`${nome} editado`);
    await tipo.exigeGuia().uncheck();
    await tipo.salvar();

    await tipo.abrirEdicao(id);
    await page.reload();
    await expect(tipo.nome()).toHaveValue(`${nome} editado`);
    await expect(tipo.exigeGuia()).not.toBeChecked();
    expect(await obterTipoAtendimento(api, id)).toMatchObject({ descricao: `${nome} editado`, exigeGuia: false });
  });

  test('TAT-C7 · inativa e reativa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('TAT-C7');
    const id = await tipoExistente(api, rastreador, nome);
    const tipo = new TipoAtendimentoPage(page);

    for (const ativo of [false, true]) {
      await test.step(ativo ? 'reativar' : 'inativar', async () => {
        await tipo.abrirEdicao(id);
        await expect(tipo.nome()).toHaveValue(nome);
        await tipo.ativo().setChecked(ativo);
        await tipo.salvar();

        await tipo.pesquisar(nome);
        await expect(tipo.linha(nome).getByText(ativo ? 'Ativo' : 'Inativo', { exact: true })).toBeVisible();
        expect((await obterTipoAtendimento(api, id)).isAtivo).toBe(ativo);
      });
    }
  });

  test('TAT-C8 · voltar sem salvar não grava', async ({ page, api }) => {
    const nome = nomeE2E('TAT-C8');
    const tipo = new TipoAtendimentoPage(page);

    await tipo.abrirNovo();
    await tipo.nome().fill(nome);
    await tipo.voltar();

    expect(await buscarTiposAtendimento(api, nome)).toHaveLength(0);
  });
});
