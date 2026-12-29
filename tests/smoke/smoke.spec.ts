import { buscarSalas, criarSala, excluirSala } from '../../src/api/salas.ts';
import { unidadeDeReferencia } from '../../src/api/unidades.ts';
import { nomeE2E } from '../../src/data/nomes.ts';
import { expect, test } from '../../src/fixtures/index.ts';

// Teste-exemplo da fundação: valida API, rastreador e limpeza por ID (sem UI).
test('FUNDACAO · cria uma sala pela API e remove por ID', { tag: '@smoke' }, async ({ api, rastreador }) => {
  const unidade = await unidadeDeReferencia(api);
  const nome = nomeE2E('FUNDACAO');

  const id = await criarSala(api, {
    nome,
    maxPacientesPorHorario: 1,
    isAtivo: true,
    idUnidade: Number(unidade.id),
  });
  rastreador.registrar('sala', id, async () => {
    await excluirSala(api, id);
    return 'removido';
  });

  await expect.poll(async () => (await buscarSalas(api, nome)).map((sala) => sala.id)).toEqual([id]);
});
