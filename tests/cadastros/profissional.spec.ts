// Matriz aplicável (spec §6):
//   C1 lista com busca (paginação fora: registros não podem ser excluídos)
//   C2, C3, C6 criação e edição pela tela
//   C4 nome, sexo e CPF marcados como obrigatórios; formatos de celular, telefone e e-mail
//   C5 CPF único (índice uq_cfg_profissional_cpf)
//   C7 só inativar/reativar (não há exclusão) | C8 "Voltar" sai sem gravar
// Resíduo: sem DELETE na API, os registros E2E ficam inativos (docs/limitacoes-api.md).
import type { APIRequestContext, Page } from '@playwright/test';
import {
  buscarProfissionais,
  criarProfissional,
  obterProfissional,
  unidadesDoProfissional,
  vincularUnidade,
} from '../../src/api/profissionais.ts';
import { unidadeDeReferencia, type Unidade } from '../../src/api/unidades.ts';
import { gerarCpf } from '../../src/data/cpf.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { rastrearProfissional } from '../../src/fixtures/profissionais.ts';
import type { Rastreador } from '../../src/fixtures/rastreador.ts';
import { ProfissionalPage } from '../../src/pages/ProfissionalPage.ts';

/** Pré-condição por API. */
async function profissionalExistente(
  api: APIRequestContext,
  rastreador: Rastreador,
  unidade: Unidade,
  nome: string,
  cpf = gerarCpf(),
) {
  const id = await criarProfissional(api, { nome, cpf });
  rastrearProfissional(rastreador, api, id);
  await vincularUnidade(api, id, Number(unidade.id));
  return id;
}

/** Rede de segurança: se o sistema aceitar o que deveria recusar, o registro é inativado. */
function rastrearCriacaoIndevida(page: Page, api: APIRequestContext, rastreador: Rastreador) {
  page.on('response', async (r) => {
    if (r.request().method() === 'POST' && r.url().endsWith('/api/profissionais') && r.ok()) {
      rastrearProfissional(rastreador, api, ((await r.json()) as { id: string }).id);
    }
  });
}

test.describe('Cadastro · Profissional', { tag: '@cadastro' }, () => {
  let unidade: Unidade;

  test.beforeEach(async ({ api }) => {
    unidade = await unidadeDeReferencia(api);
  });

  test('PROF-C1 · lista e pesquisa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('PROF-C1');
    await profissionalExistente(api, rastreador, unidade, nome);
    const prof = new ProfissionalPage(page);

    await prof.abrirLista();
    await prof.pesquisar(nome);
    await expect(prof.linha(nome)).toContainText('Ativo');
    await expect(prof.linha(nome)).toContainText(unidade.nomeFantasia);
    await expect(page.getByText('1–1 de 1')).toBeVisible();
  });

  test('PROF-C2 · cria com os obrigatórios e aparece na lista', { tag: '@smoke' }, async ({ page, api, rastreador }) => {
    const nome = nomeE2E('PROF-C2');
    const cpf = gerarCpf();
    const prof = new ProfissionalPage(page);

    await prof.abrirNovo();
    await prof.nome().fill(nome);
    await prof.selecionar('sexo', 'Feminino');
    await prof.cpf().fill(cpf);
    const id = await prof.criar();
    rastrearProfissional(rastreador, api, id);
    await prof.aguardarLista();

    await prof.pesquisar(nome);
    await expect(prof.linha(nome)).toContainText('Ativo');
    expect(await obterProfissional(api, id)).toMatchObject({ nome, cpf, sexo: 'F', isAtivo: true });
  });

  test('PROF-C3 · cria com os demais campos e reabre', async ({ page, api, rastreador }) => {
    // Conselho e data de nascimento ficam em testes próprios, pendentes por defeito.
    const nome = nomeE2E('PROF-C3');
    const cpf = gerarCpf();
    const prof = new ProfissionalPage(page);

    await prof.abrirNovo();
    await prof.nome().fill(nome);
    await prof.selecionar('sexo', 'Masculino');
    await prof.cpf().fill(cpf);
    await prof.cns().fill('700000000000005');
    await prof.selecionar('especialidade', 'Acupuntura');
    await prof.rqe().fill('12345');
    await prof.registro().fill('54321');
    await prof.selecionar('uf', 'DF');
    await prof.unidade(unidade.nomeFantasia).check();
    await prof.aba('Endereço e Contato');
    await prof.endereco().fill('Rua E2E');
    await prof.numero().fill('10');
    await prof.cidade().fill('Brasília');
    await prof.celular().fill('61999998888');
    await prof.telefone().fill('6133334444');
    await prof.email().fill('e2e@exemplo.com');
    const id = await prof.criar();
    rastrearProfissional(rastreador, api, id);
    await prof.aguardarLista();

    await prof.abrirEdicao(id);
    await expect(prof.nome()).toHaveValue(nome);
    await expect(prof.sexo()).toHaveText('Masculino');
    await expect(prof.cns()).toHaveValue('700000000000005');
    await expect(prof.especialidade()).toHaveText('Acupuntura');
    await expect(prof.rqe()).toHaveValue('12345');
    await expect(prof.registro()).toHaveValue('54321');
    await expect(prof.uf()).toHaveText('DF');
    await expect(prof.unidade(unidade.nomeFantasia)).toBeChecked();
    await prof.aba('Endereço e Contato');
    await expect(prof.endereco()).toHaveValue('Rua E2E');
    await expect(prof.numero()).toHaveValue('10');
    await expect(prof.cidade()).toHaveValue('Brasília');
    await expect(prof.celular()).toHaveValue('(61) 99999-8888');
    await expect(prof.telefone()).toHaveValue('(61) 3333-4444');
    await expect(prof.email()).toHaveValue('e2e@exemplo.com');

    expect(await obterProfissional(api, id)).toMatchObject({ nome, cpf, sexo: 'M' });
    expect(await unidadesDoProfissional(api, id)).toEqual(
      expect.arrayContaining([expect.objectContaining({ unidadeId: Number(unidade.id) })]),
    );
  });

  test('PROF-C3-CONSELHO · grava o conselho', async ({ page, api, rastreador }) => {
    test.fixme(true, 'Lista de Conselho vazia no Docker (/api/tiss/dominios responde 500)');
    const id = await profissionalExistente(api, rastreador, unidade, nomeE2E('PROF-C3'));
    const prof = new ProfissionalPage(page);

    await prof.abrirEdicao(id);
    await prof.conselho().click();
    await page.getByRole('option', { name: 'CREFITO', exact: true }).click();
    await prof.salvar();

    expect(await obterProfissional(api, id)).toMatchObject({ conselho: 'CREFITO' });
  });

  test('PROF-C3-NASCIMENTO · grava a data de nascimento', async ({ page, api, rastreador }) => {
    test.fixme(true, 'Defeito: o front envia e lê "nascimento"; a API usa "dataNascimento"');
    const id = await profissionalExistente(api, rastreador, unidade, nomeE2E('PROF-C3'));
    const prof = new ProfissionalPage(page);

    await prof.abrirEdicao(id);
    await prof.nascimento().fill('1985-03-20');
    await prof.salvar();
    await page.reload();

    await expect(prof.nascimento()).toHaveValue('1985-03-20');
  });

  for (const faltante of ['nome', 'sexo', 'CPF'] as const) {
    test(`PROF-C4 · não cria sem ${faltante}`, async ({ page, api, rastreador }) => {
      test.fixme(faltante === 'sexo', 'Defeito: a tela marca "Sexo *", mas o profissional é criado sem ele');
      const prof = new ProfissionalPage(page);
      rastrearCriacaoIndevida(page, api, rastreador);

      await prof.abrirNovo();
      if (faltante !== 'nome') await prof.nome().fill(nomeE2E('PROF-C4'));
      if (faltante !== 'sexo') await prof.selecionar('sexo', 'Feminino');
      if (faltante !== 'CPF') await prof.cpf().fill(gerarCpf());
      await prof.clicarCriar();

      await expect(page.getByText('Erro ao salvar profissional')).toBeVisible();
      await expect(page).toHaveURL(/\/gestao-profissionais\/novo$/);
    });
  }

  for (const [campo, valor, mensagem] of [
    ['celular', '6199', 'Celular incompleto'],
    ['telefone', '6133', 'Telefone incompleto'],
    ['email', 'sem-arroba', 'E-mail inválido.'],
  ] as const) {
    test(`PROF-C4 · recusa ${campo} incompleto ou inválido`, async ({ page, api, rastreador }) => {
      const nome = nomeE2E('PROF-C4');
      const prof = new ProfissionalPage(page);
      rastrearCriacaoIndevida(page, api, rastreador);

      await prof.abrirNovo();
      await prof.nome().fill(nome);
      await prof.selecionar('sexo', 'Feminino');
      await prof.cpf().fill(gerarCpf());
      await prof.aba('Endereço e Contato');
      await prof[campo]().fill(valor);
      await prof.clicarCriar();

      await expect(page.getByText(mensagem)).toBeVisible();
      await expect(page.getByText('Dados inválidos')).toBeVisible();
      expect(await buscarProfissionais(api, nome)).toHaveLength(0);
    });
  }

  test('PROF-C5 · não cria com CPF já cadastrado', async ({ page, api, rastreador }) => {
    const cpf = gerarCpf();
    await profissionalExistente(api, rastreador, unidade, nomeE2E('PROF-C5'), cpf);
    const duplicado = nomeE2E('PROF-C5');
    const prof = new ProfissionalPage(page);
    rastrearCriacaoIndevida(page, api, rastreador);

    await prof.abrirNovo();
    await prof.nome().fill(duplicado);
    await prof.selecionar('sexo', 'Feminino');
    await prof.cpf().fill(cpf);
    await prof.clicarCriar();

    await expect(page.getByText('Erro ao salvar profissional')).toBeVisible();
    expect(await buscarProfissionais(api, duplicado)).toHaveLength(0);
  });

  test('PROF-C6 · edita e persiste após recarregar', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('PROF-C6');
    const id = await profissionalExistente(api, rastreador, unidade, nome);
    const prof = new ProfissionalPage(page);

    await prof.abrirEdicao(id);
    await expect(prof.nome()).toHaveValue(nome);
    await expect(prof.unidade(unidade.nomeFantasia)).toBeChecked();
    await prof.nome().fill(`${nome} editado`);
    await prof.registro().fill('999');
    await prof.salvar();

    await prof.abrirEdicao(id);
    await page.reload();
    await expect(prof.nome()).toHaveValue(`${nome} editado`);
    await expect(prof.registro()).toHaveValue('999');
    expect(await obterProfissional(api, id)).toMatchObject({ nome: `${nome} editado` });
  });

  test('PROF-C7 · inativa e reativa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('PROF-C7');
    const id = await profissionalExistente(api, rastreador, unidade, nome);
    const prof = new ProfissionalPage(page);

    for (const ativo of [false, true]) {
      await test.step(ativo ? 'reativar' : 'inativar', async () => {
        await prof.abrirEdicao(id);
        await expect(prof.nome()).toHaveValue(nome);
        await expect(prof.unidade(unidade.nomeFantasia)).toBeChecked();
        await prof.ativo().setChecked(ativo);
        await prof.salvar();

        await prof.abrirLista();
        await prof.pesquisar(nome);
        await expect(prof.linha(nome).getByText(ativo ? 'Ativo' : 'Inativo', { exact: true })).toBeVisible();
        expect((await obterProfissional(api, id)).isAtivo).toBe(ativo);
      });
    }
  });

  test('PROF-C8 · voltar sem salvar não grava', async ({ page, api }) => {
    const nome = nomeE2E('PROF-C8');
    const prof = new ProfissionalPage(page);

    await prof.abrirNovo();
    await prof.nome().fill(nome);
    await prof.voltar();

    expect(await buscarProfissionais(api, nome)).toHaveLength(0);
  });
});
