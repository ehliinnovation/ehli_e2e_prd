import type { Page } from '@playwright/test';

const ROTA = '/configuracao-geral/tipo-atendimento/gestao-tipos-atendimento';

export class TipoAtendimentoPage {
  constructor(readonly page: Page) {}

  readonly nome = () => this.page.getByRole('textbox', { name: 'Tipo de Atendimento *' });
  readonly descricao = () => this.page.getByRole('textbox', { name: 'Descrição do atendimento' });
  readonly exigeGuia = () => this.page.getByRole('checkbox', { name: 'Exige guia' });
  readonly documentos = () => this.page.getByRole('combobox', { name: 'Documentos obrigatórios' });
  readonly faturamento = () => this.page.getByRole('combobox', { name: /Responsável pelo faturamento/ });
  readonly ativo = () => this.page.getByRole('checkbox', { name: /^(Ativo|Inativo)$/ });
  readonly linha = (texto: string) => this.page.getByRole('row').filter({ hasText: texto });

  async abrirLista(): Promise<void> {
    await this.page.goto(ROTA);
  }

  async abrirNovo(): Promise<void> {
    await this.abrirLista();
    await this.page.getByRole('button', { name: 'Novo Tipo de Atendimento' }).click();
    await this.nome().waitFor();
  }

  async abrirEdicao(id: string): Promise<void> {
    await this.page.goto(`${ROTA}/${id}`);
  }

  async pesquisar(termo: string): Promise<void> {
    await this.page.getByPlaceholder('Buscar por tipo de atendimento...').fill(termo);
  }

  /** Clica em "Criar Tipo de Atendimento" e devolve o id gerado pela API. */
  async criar(): Promise<string> {
    const resposta = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/tipos-atendimento$/.test(new URL(r.url()).pathname),
    );
    await this.page.getByRole('button', { name: 'Criar Tipo de Atendimento' }).click();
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
