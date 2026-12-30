// Matriz aplicável (spec §6):
//   C1 lista com busca e paginação | C2, C3, C6 criação e edição pela tela
//   C4 a tela marca nome, CBO e conselho como obrigatórios
//   C7 só inativar/reativar (não há exclusão) | C8 "Voltar" sai sem gravar
//   C5 fora: não há regra de duplicidade documentada.
// Específico: especialidade padrão TISS é somente leitura.
// Resíduo: sem DELETE na API, os registros E2E ficam inativos (docs/limitacoes-api.md).
import type { APIRequestContext } from '@playwright/test';
import { buscarEspecialidades, criarEspecialidade, obterEspecialidade } from '../../src/api/especialidades.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { rastrearEspecialidade } from '../../src/fixtures/especialidades.ts';
import type { Rastreador } from '../../src/fixtures/rastreador.ts';
import { EspecialidadePage } from '../../src/pages/EspecialidadePage.ts';

// No front em Docker, /api/tiss/dominios responde 500 e as listas de CBO e Conselho vêm vazias.
// Remover as marcações quando o defeito for corrigido (docs/limitacoes-api.md).
const DEFEITO_DOMINIOS = 'Listas de CBO/Conselho vazias no Docker (/api/tiss/dominios responde 500)';

/** Pré-condição por API. */
async function especialidadeExistente(api: APIRequestContext, rastreador: Rastreador, nome: string) {
  const id = await criarEspecialidade(api, {
    nome,
    codigoCbo: '225125',
    conselho: 'CRM',
    descricao: null,
    isAtivo: true,
  });
  rastrearEspecialidade(rastreador, api, id);
  return id;
}

test.describe('Cadastro · Especialidade', { tag: '@cadastro' }, () => {
  test('ESP-C1 · lista, pagina e pesquisa', async ({ page, api }) => {
    // Usa as especialidades padrão já existentes: não cria resíduo.
    const { totalCount } = await buscarEspecialidades(api, {});
    expect(totalCount, 'o ambiente precisa ter mais de uma página').toBeGreaterThan(20);
    const esp = new EspecialidadePage(page);

    await esp.abrirLista();
    await expect(page.getByText(`1–20 de ${totalCount}`)).toBeVisible();
    await page.getByRole('button', { name: /next page/i }).click();
    await expect(page.getByText(new RegExp(`^21–\\d+ de ${totalCount}$`))).toBeVisible();

    await esp.pesquisar('Acupuntura');
    await expect(esp.linha('Acupuntura')).toContainText('Padrão TISS');
  });

  test('ESP-TISS · padrão TISS não abre para edição', async ({ page, api }) => {
    const { items } = await buscarEspecialidades(api, { tipo: 'padrao_tiss', pageSize: 1 });
    const padrao = items[0]!;
    const esp = new EspecialidadePage(page);

    await esp.abrirEdicao(padrao.id);
    await expect(page.getByText('não pode ser editada')).toBeVisible();
    await expect(esp.nome()).toBeDisabled();
    await expect(esp.ativo()).toBeDisabled();
  });

  test('ESP-C2 · cria com os obrigatórios e aparece na lista', { tag: '@smoke' }, async ({ page, api, rastreador }) => {
    test.fixme(true, DEFEITO_DOMINIOS);
    const nome = nomeE2E('ESP-C2');
    const esp = new EspecialidadePage(page);

    await esp.abrirNova();
    await esp.nome().fill(nome);
    await esp.selecionar('cbo');
    const conselho = await esp.selecionar('conselho');
    const id = await esp.criar();
    rastrearEspecialidade(rastreador, api, id);

    await esp.pesquisar(nome);
    await expect(esp.linha(nome)).toContainText('Personalizada');
    await expect(esp.linha(nome)).toContainText('Ativo');
    expect(await obterEspecialidade(api, id)).toMatchObject({ nome, conselho, tipo: 'personalizada', isAtivo: true });
  });

  test('ESP-C3 · cria com todos os campos e reabre', async ({ page, api, rastreador }) => {
    test.fixme(true, DEFEITO_DOMINIOS);
    const nome = nomeE2E('ESP-C3');
    const descricao = 'Descrição E2E\ncom duas linhas';
    const esp = new EspecialidadePage(page);

    await esp.abrirNova();
    await esp.nome().fill(nome);
    const cbo = await esp.selecionar('cbo', 1);
    const conselho = await esp.selecionar('conselho', 1);
    await esp.descricao().fill(descricao);
    await esp.ativo().uncheck();
    const id = await esp.criar();
    rastrearEspecialidade(rastreador, api, id);

    await esp.abrirEdicao(id);
    await expect(esp.nome()).toHaveValue(nome);
    await expect(esp.cbo()).toHaveText(cbo);
    await expect(esp.conselho()).toHaveText(conselho);
    await expect(esp.descricao()).toHaveValue(descricao);
    await expect(esp.ativo()).not.toBeChecked();
    const salvo = await obterEspecialidade(api, id);
    expect(salvo).toMatchObject({ nome, conselho, descricao, isAtivo: false });
    expect(cbo.startsWith(salvo.codigoCbo!)).toBe(true);
  });

  for (const faltante of ['nome', 'cbo', 'conselho'] as const) {
    test(`ESP-C4 · não cria sem ${faltante}`, async ({ page, api, rastreador }) => {
      test.fixme(true, DEFEITO_DOMINIOS);
      const nome = nomeE2E('ESP-C4');
      const esp = new EspecialidadePage(page);
      // Se o sistema aceitar indevidamente, o registro ainda assim é inativado.
      page.on('response', async (r) => {
        if (r.request().method() === 'POST' && r.url().endsWith('/api/especialidades') && r.ok()) {
          rastrearEspecialidade(rastreador, api, ((await r.json()) as { id: string }).id);
        }
      });

      await esp.abrirNova();
      if (faltante !== 'nome') await esp.nome().fill(nome);
      if (faltante !== 'cbo') await esp.selecionar('cbo');
      if (faltante !== 'conselho') await esp.selecionar('conselho');
      await page.getByRole('button', { name: 'Criar Especialidade' }).click();

      await expect(
        page.getByText(faltante === 'nome' ? 'Nome obrigatório' : 'Erro ao salvar especialidade'),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/gestao-especialidades\/novo$/);
    });
  }

  test('ESP-C6 · edita e persiste após recarregar', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('ESP-C6');
    const id = await especialidadeExistente(api, rastreador, nome);
    const esp = new EspecialidadePage(page);

    await esp.abrirEdicao(id);
    await expect(esp.nome()).toHaveValue(nome);
    await esp.nome().fill(`${nome} editada`);
    await esp.descricao().fill('Alterada pelo E2E');
    await esp.salvar();

    await esp.abrirEdicao(id);
    await page.reload();
    await expect(esp.nome()).toHaveValue(`${nome} editada`);
    await expect(esp.descricao()).toHaveValue('Alterada pelo E2E');
    expect(await obterEspecialidade(api, id)).toMatchObject({
      nome: `${nome} editada`,
      descricao: 'Alterada pelo E2E',
      conselho: 'CRM',
      codigoCbo: '225125',
    });
  });

  test('ESP-C7 · inativa e reativa', async ({ page, api, rastreador }) => {
    const nome = nomeE2E('ESP-C7');
    const id = await especialidadeExistente(api, rastreador, nome);
    const esp = new EspecialidadePage(page);

    for (const ativo of [false, true]) {
      await test.step(ativo ? 'reativar' : 'inativar', async () => {
        await esp.abrirEdicao(id);
        await expect(esp.nome()).toHaveValue(nome);
        await esp.ativo().setChecked(ativo);
        await esp.salvar();

        await esp.pesquisar(nome);
        await expect(esp.linha(nome).getByText(ativo ? 'Ativo' : 'Inativo', { exact: true })).toBeVisible();
        expect((await obterEspecialidade(api, id)).isAtivo).toBe(ativo);
      });
    }
  });

  test('ESP-C8 · voltar sem salvar não grava', async ({ page, api }) => {
    const nome = nomeE2E('ESP-C8');
    const esp = new EspecialidadePage(page);

    await esp.abrirNova();
    await esp.nome().fill(nome);
    await esp.voltar();

    expect((await buscarEspecialidades(api, { search: nome })).items).toHaveLength(0);
  });
});
