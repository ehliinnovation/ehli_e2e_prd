// Matriz aplicável (spec §6):
//   C1 há lista com busca e paginação | C2, C3, C6 criação e edição pela tela
//   C4 nome e unidade são obrigatórios | C7 só inativar/reativar (a tela não exclui)
//   C8 "Voltar" sai sem gravar
//   C5 fora: não há regra de duplicidade confirmada.
import type { APIRequestContext } from '@playwright/test';
import { buscarSalas, criarSala, obterSala } from '../../src/api/salas.ts';
import { unidadeDeReferencia, type Unidade } from '../../src/api/unidades.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import type { Rastreador } from '../../src/fixtures/rastreador.ts';
import { rastrearSala } from '../../src/fixtures/salas.ts';
import { SalaPage } from '../../src/pages/SalaPage.ts';

/** Pré-condição por API. */
async function salaExistente(api: APIRequestContext, rastreador: Rastreador, unidade: Unidade, nome: string) {
  const id = await criarSala(api, { nome, maxPacientesPorHorario: 1, isAtivo: true, idUnidade: Number(unidade.id) });
  rastrearSala(rastreador, api, id);
  return id;
}

test.describe('Cadastro · Sala', { tag: '@cadastro' }, () => {
  let unidade: Unidade;

  test.beforeEach(async ({ api }) => {
    unidade = await unidadeDeReferencia(api);
  });

  test('SALA-C1 · lista, pesquisa e pagina', async ({ page, api, rastreador }) => {
    const prefixo = nomeE2E('SALA-C1');
    for (let i = 1; i <= 6; i++) await salaExistente(api, rastreador, unidade, `${prefixo} item${i}`);
    const sala = new SalaPage(page);

    await sala.abrirLista();
    await sala.pesquisar(prefixo);
    await expect(page.getByText('1–6 de 6')).toBeVisible();

    await page.getByRole('combobox', { name: 'Linhas por página:' }).click();
    await page.getByRole('option', { name: '5', exact: true }).click();
    await expect(sala.linha(prefixo)).toHaveCount(5);

    await page.getByRole('button', { name: /next page/i }).click();
    await expect(page.getByText('6–6 de 6')).toBeVisible();
    await expect(sala.linha(prefixo)).toHaveCount(1);
  });

  test('SALA-C2 · cria com os obrigatórios e aparece na lista', { tag: '@smoke' }, async ({ page, api, rastreador }) => {
    const nome = nomeE2E('SALA-C2');
    const sala = new SalaPage(page);

    await sala.abrirNova();
    await sala.nome().fill(nome);
    await sala.selecionarUnidade(unidade.nomeFantasia);
    const id = await sala.criar();
    rastrearSala(rastreador, api, id);

    await sala.pesquisar(nome);
    await expect(sala.linha(nome)).toContainText('Ativo');
    expect(await obterSala(api, id)).toMatchObject({
      nome,
      maxPacientesPorHorario: 1,
      isAtivo: true,
      unidade: { id: Number(unidade.id) },
    });
  });

  test('SALA-C3 · cria com todos os campos e reabre', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('SALA-C3');
    const sala = new SalaPage(page);

    await sala.abrirNova();
    await sala.nome().fill(nome);
    await sala.selecionarUnidade(unidade.nomeFantasia);
    await sala.maxPacientes().fill('4');
    await sala.ativo().uncheck();
    const id = await sala.criar();
    rastrearSala(rastreador, api, id);

    await sala.abrirEdicao(id);
    await expect(sala.nome()).toHaveValue(nome);
    await expect(sala.unidade()).toHaveValue(unidade.nomeFantasia);
    await expect(sala.maxPacientes()).toHaveValue('4');
    await expect(sala.ativo()).not.toBeChecked();
    expect(await obterSala(api, id)).toMatchObject({ nome, maxPacientesPorHorario: 4, isAtivo: false });
  });

  for (const faltante of ['nome', 'unidade'] as const) {
    test(`SALA-C4 · não cria sem ${faltante}`, async ({ page, api, rastreador }) => {
      const nome = nomeE2E('SALA-C4');
      const sala = new SalaPage(page);
      // Se o sistema aceitar indevidamente, o registro ainda assim é limpo.
      page.on('response', async (r) => {
        if (r.request().method() === 'POST' && r.url().endsWith('/api/salas') && r.ok()) {
          rastrearSala(rastreador, api, ((await r.json()) as { id: string }).id);
        }
      });

      await sala.abrirNova();
      if (faltante !== 'nome') await sala.nome().fill(nome);
      if (faltante !== 'unidade') await sala.selecionarUnidade(unidade.nomeFantasia);
      await page.getByRole('button', { name: 'Criar Sala' }).click();

      await expect(page.getByText('Erro ao salvar sala')).toBeVisible();
      await expect(page).toHaveURL(/\/gestao-salas\/novo$/);
      if (faltante === 'unidade') expect(await buscarSalas(api, nome)).toHaveLength(0);
    });
  }

  test('SALA-C6 · edita e persiste após recarregar', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('SALA-C6');
    const id = await salaExistente(api, rastreador, unidade, nome);
    const sala = new SalaPage(page);

    await sala.abrirEdicao(id);
    await expect(sala.nome()).toHaveValue(nome);
    await sala.nome().fill(`${nome} editada`);
    await sala.maxPacientes().fill('3');
    await sala.salvar();

    await sala.abrirEdicao(id);
    await page.reload();
    await expect(sala.nome()).toHaveValue(`${nome} editada`);
    await expect(sala.maxPacientes()).toHaveValue('3');
    expect(await obterSala(api, id)).toMatchObject({ nome: `${nome} editada`, maxPacientesPorHorario: 3 });
  });

  test('SALA-C7 · inativa e reativa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('SALA-C7');
    const id = await salaExistente(api, rastreador, unidade, nome);
    const sala = new SalaPage(page);

    for (const ativo of [false, true]) {
      await test.step(ativo ? 'reativar' : 'inativar', async () => {
        await sala.abrirEdicao(id);
        await expect(sala.nome()).toHaveValue(nome);
        await sala.ativo().setChecked(ativo);
        await sala.salvar();

        await sala.pesquisar(nome);
        await expect(sala.linha(nome).getByText(ativo ? 'Ativo' : 'Inativo', { exact: true })).toBeVisible();
        expect((await obterSala(api, id)).isAtivo).toBe(ativo);
      });
    }
  });

  test('SALA-C8 · voltar sem salvar não grava', async ({ page, api }) => {
    const nome = nomeE2E('SALA-C8');
    const sala = new SalaPage(page);

    await sala.abrirNova();
    await sala.nome().fill(nome);
    await sala.selecionarUnidade(unidade.nomeFantasia);
    await sala.voltar();

    expect(await buscarSalas(api, nome)).toHaveLength(0);
  });
});
