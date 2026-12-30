// Matriz aplicável (spec §6):
//   C1 lista com busca por nome e CNPJ (paginação fora: registros não podem ser excluídos)
//   C2, C3, C6 criação e edição pela tela | C4 nome obrigatório
//   C5 CNPJ único (índice uk_convenio_cnpj)
//   C7 só inativar/reativar (não há exclusão) | C8 "Voltar" sai sem gravar
// Fora daqui: abas Procedimentos, Pacotes e Especificação TISS (dependem de outros cadastros).
// Todo convênio de teste leva CNPJ: a API só aceita um registro com CNPJ vazio.
// Resíduo: sem DELETE na API, os registros E2E ficam inativos (docs/limitacoes-api.md).
import type { APIRequestContext, Page } from '@playwright/test';
import { buscarConvenios, criarConvenio, obterConvenio } from '../../src/api/convenios.ts';
import { gerarCnpj } from '../../src/data/cnpj.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { rastrearConvenio } from '../../src/fixtures/convenios.ts';
import type { Rastreador } from '../../src/fixtures/rastreador.ts';
import { ConvenioPage } from '../../src/pages/ConvenioPage.ts';

/** Pré-condição por API. */
async function convenioExistente(api: APIRequestContext, rastreador: Rastreador, nome: string, cnpj = gerarCnpj()) {
  const id = await criarConvenio(api, { nome, cnpj });
  rastrearConvenio(rastreador, api, id);
  return id;
}

/** Rede de segurança: se o sistema aceitar o que deveria recusar, o registro é inativado. */
function rastrearCriacaoIndevida(page: Page, api: APIRequestContext, rastreador: Rastreador) {
  page.on('response', async (r) => {
    if (r.request().method() === 'POST' && r.url().endsWith('/api/convenios') && r.ok()) {
      rastrearConvenio(rastreador, api, ((await r.json()) as { id: string }).id);
    }
  });
}

test.describe('Cadastro · Convênio', { tag: '@cadastro' }, () => {
  test('CONV-C1 · lista e pesquisa por nome e CNPJ', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('CONV-C1');
    const cnpj = gerarCnpj();
    await convenioExistente(api, rastreador, nome, cnpj);
    const conv = new ConvenioPage(page);

    await conv.abrirLista();
    for (const termo of [nome, cnpj]) {
      await conv.pesquisar(termo);
      await expect(page.getByText('1–1 de 1')).toBeVisible();
      await expect(conv.linha(nome)).toContainText('Ativo');
    }
  });

  test('CONV-C2 · cria com nome e CNPJ e aparece na lista', { tag: '@smoke' }, async ({ page, api, rastreador }) => {
    const nome = nomeE2E('CONV-C2');
    const cnpj = gerarCnpj();
    const conv = new ConvenioPage(page);

    await conv.abrirNovo();
    await conv.preencherNome(nome);
    await conv.cnpj().fill(cnpj);
    const id = await conv.criar();
    rastrearConvenio(rastreador, api, id);
    await conv.aguardarLista();

    await conv.pesquisar(nome);
    await expect(conv.linha(nome)).toContainText('Ativo');
    expect(await obterConvenio(api, id)).toMatchObject({ nome, cnpj, isAtivo: true });
  });

  test('CONV-C2-SEM-CNPJ · cria mais de um convênio sem CNPJ', async ({ page, api, rastreador }) => {
    test.fixme(true, 'Defeito: CNPJ vazio é gravado como texto em coluna única; o segundo sem CNPJ recebe 500');
    const conv = new ConvenioPage(page);
    await conv.abrirNovo();
    await conv.preencherNome(nomeE2E('CONV-C2'));
    const id = await conv.criar();
    rastrearConvenio(rastreador, api, id);
  });

  test('CONV-C3 · cria com os campos principais e plano, e reabre', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('CONV-C3');
    const cnpj = gerarCnpj();
    const conv = new ConvenioPage(page);

    await conv.abrirNovo();
    await conv.preencherNome(nome);
    await conv.razaoSocial().fill('Operadora E2E Ltda');
    await conv.cnpj().fill(cnpj);
    await conv.tipo().click();
    await page.getByRole('option', { name: 'Outros', exact: true }).click();
    await conv.ans().fill('123456');
    await conv.observacoes().fill('Observação E2E');
    await conv.adicionarPlano();
    await conv.planoNome().fill('Plano E2E');
    await conv.planoCodigo().fill('P1');
    await conv.aba('Contato e Integração TISS');
    await conv.responsavel().fill('Responsável E2E');
    await conv.telefone().fill('6133334444');
    await conv.email().fill('e2e@exemplo.com');
    const id = await conv.criar();
    rastrearConvenio(rastreador, api, id);
    await conv.aguardarLista();

    await conv.abrirEdicao(id);
    await expect(conv.nome()).toHaveValue(nome);
    await expect(conv.razaoSocial()).toHaveValue('Operadora E2E Ltda');
    await expect(conv.cnpj()).toHaveValue(cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'));
    await expect(conv.tipo()).toHaveText('Outros');
    await expect(conv.ans()).toHaveValue('123456');
    await expect(conv.observacoes()).toHaveValue('Observação E2E');
    await expect(conv.planoNome()).toHaveValue('Plano E2E');
    await expect(conv.planoCodigo()).toHaveValue('P1');
    await expect(conv.ativo()).toBeChecked();
    await conv.aba('Contato e Integração TISS');
    await expect(conv.responsavel()).toHaveValue('Responsável E2E');
    await expect(conv.email()).toHaveValue('e2e@exemplo.com');

    expect(await obterConvenio(api, id)).toMatchObject({
      nome,
      cnpj,
      tipo: 'outros',
      registroAns: '123456',
      isAtivo: true,
      planos: [expect.objectContaining({ nome: 'Plano E2E', codigo: 'P1' })],
    });
  });

  test('CONV-C3-INATIVO · cria já inativo', async ({ page, api, rastreador }) => {
    test.fixme(true, 'Defeito: a API ignora isAtivo=false na criação do convênio');
    const conv = new ConvenioPage(page);
    await conv.abrirNovo();
    await conv.preencherNome(nomeE2E('CONV-C3'));
    await conv.cnpj().fill(gerarCnpj());
    await conv.ativo().uncheck();
    const id = await conv.criar();
    rastrearConvenio(rastreador, api, id);

    expect((await obterConvenio(api, id)).isAtivo).toBe(false);
  });

  test('CONV-C4 · não cria sem nome', async ({ page, api, rastreador }) => {
    const cnpj = gerarCnpj();
    const conv = new ConvenioPage(page);
    rastrearCriacaoIndevida(page, api, rastreador);

    await conv.abrirNovo();
    await conv.cnpj().fill(cnpj);
    await conv.clicarCriar();

    await expect(page.getByText('Erro ao salvar convênio')).toBeVisible();
    await expect(page).toHaveURL(/\/gestao-convenios\/novo$/);
    expect(await buscarConvenios(api, cnpj)).toHaveLength(0);
  });

  test('CONV-C5 · não cria com CNPJ já cadastrado', async ({ page, api, rastreador }) => {
    const cnpj = gerarCnpj();
    await convenioExistente(api, rastreador, nomeE2E('CONV-C5'), cnpj);
    const duplicado = nomeE2E('CONV-C5');
    const conv = new ConvenioPage(page);
    rastrearCriacaoIndevida(page, api, rastreador);

    await conv.abrirNovo();
    await conv.preencherNome(duplicado);
    await conv.cnpj().fill(cnpj);
    await conv.clicarCriar();

    await expect(page.getByText('Erro ao salvar convênio')).toBeVisible();
    expect(await buscarConvenios(api, duplicado)).toHaveLength(0);
  });

  test('CONV-C6 · edita e persiste após recarregar', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('CONV-C6');
    const id = await convenioExistente(api, rastreador, nome);
    const conv = new ConvenioPage(page);

    await conv.abrirEdicao(id);
    await expect(conv.nome()).toHaveValue(nome);
    await conv.preencherNome(`${nome} editado`);
    await conv.razaoSocial().fill('Alterada pelo E2E');
    await conv.salvar();

    await conv.abrirEdicao(id);
    await page.reload();
    await expect(conv.nome()).toHaveValue(`${nome} editado`);
    await expect(conv.razaoSocial()).toHaveValue('Alterada pelo E2E');
    expect(await obterConvenio(api, id)).toMatchObject({ nome: `${nome} editado`, razaoSocial: 'Alterada pelo E2E' });
  });

  test('CONV-C7 · inativa e reativa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('CONV-C7');
    const id = await convenioExistente(api, rastreador, nome);
    const conv = new ConvenioPage(page);

    for (const ativo of [false, true]) {
      await test.step(ativo ? 'reativar' : 'inativar', async () => {
        await conv.abrirEdicao(id);
        await expect(conv.nome()).toHaveValue(nome);
        await conv.ativo().setChecked(ativo);
        await conv.salvar();

        await conv.pesquisar(nome);
        await expect(conv.linha(nome).getByText(ativo ? 'Ativo' : 'Inativo', { exact: true })).toBeVisible();
        expect((await obterConvenio(api, id)).isAtivo).toBe(ativo);
      });
    }
  });

  test('CONV-C8 · voltar sem salvar não grava', async ({ page, api }) => {
    const nome = nomeE2E('CONV-C8');
    const conv = new ConvenioPage(page);

    await conv.abrirNovo();
    await conv.preencherNome(nome);
    await conv.voltar();

    expect(await buscarConvenios(api, nome)).toHaveLength(0);
  });
});
