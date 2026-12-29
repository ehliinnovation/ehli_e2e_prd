import type { Page } from '@playwright/test';

const ROTA = '/configuracao-geral/sala/gestao-salas';

export class SalaPage {
  constructor(readonly page: Page) {}

  readonly nome = () => this.page.getByLabel('Nome *');
  readonly unidade = () => this.page.getByRole('combobox', { name: 'Unidade *' });
  readonly maxPacientes = () => this.page.getByLabel('Quantidade máx. de pacientes no horário *');
  readonly ativo = () => this.page.getByRole('checkbox', { name: /^(Ativo|Inativo)$/ });
  readonly linha = (texto: string) => this.page.getByRole('row').filter({ hasText: texto });

  async abrirLista(): Promise<void> {
    await this.page.goto(ROTA);
  }

  async abrirNova(): Promise<void> {
    await this.abrirLista();
    await this.page.getByRole('button', { name: 'Nova Sala' }).click();
    await this.nome().waitFor();
  }

  async abrirEdicao(id: string): Promise<void> {
    await this.page.goto(`${ROTA}/${id}`);
  }

  async pesquisar(termo: string): Promise<void> {
    await this.page.getByPlaceholder('Pesquisar por nome...').fill(termo);
  }

  async selecionarUnidade(nomeUnidade: string): Promise<void> {
    await this.unidade().fill(nomeUnidade);
    await this.page.getByRole('option', { name: nomeUnidade, exact: true }).click();
  }

  /** Clica em "Criar Sala" e devolve o id gerado pela API. */
  async criar(): Promise<string> {
    const resposta = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/salas$/.test(new URL(r.url()).pathname),
    );
    await this.page.getByRole('button', { name: 'Criar Sala' }).click();
    const { id } = (await (await resposta).json()) as { id: string };
    await this.page.waitForURL(`**${ROTA}`);
    return id;
  }

  async salvar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await this.page.waitForURL(`**${ROTA}`);
  }

  async voltar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Voltar' }).click();
    await this.page.waitForURL(`**${ROTA}`);
  }
}
