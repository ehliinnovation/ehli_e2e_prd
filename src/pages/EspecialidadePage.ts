import type { Page } from '@playwright/test';

const ROTA = '/configuracao-geral/especialidade/gestao-especialidades';

export class EspecialidadePage {
  constructor(readonly page: Page) {}

  readonly nome = () => this.page.getByRole('textbox', { name: 'Nome da Especialidade *' });
  readonly cbo = () => this.page.getByRole('combobox', { name: /Código CBO/ });
  readonly conselho = () => this.page.getByRole('combobox', { name: /Conselho Profissional/ });
  readonly descricao = () => this.page.getByRole('textbox', { name: 'Descrição' });
  readonly ativo = () => this.page.getByRole('checkbox', { name: /^(Ativo|Inativo)$/ });
  readonly linha = (texto: string) => this.page.getByRole('row').filter({ hasText: texto });

  async abrirLista(): Promise<void> {
    await this.page.goto(ROTA);
  }

  async abrirNova(): Promise<void> {
    await this.abrirLista();
    await this.page.getByRole('button', { name: 'Nova Especialidade' }).click();
    await this.nome().waitFor();
  }

  async abrirEdicao(id: string): Promise<void> {
    await this.page.goto(`${ROTA}/${id}`);
  }

  async pesquisar(termo: string): Promise<void> {
    await this.page.getByPlaceholder('Buscar por nome ou CBOS...').fill(termo);
  }

  /** Seleciona a opção de índice informado (0 é a primeira depois de "Selecione") e devolve o texto. */
  async selecionar(campo: 'cbo' | 'conselho', indice = 0): Promise<string> {
    await this[campo]().click();
    const opcao = this.page.getByRole('option').nth(indice + 1);
    const texto = (await opcao.innerText()).trim();
    await opcao.click();
    return texto;
  }

  /** Clica em "Criar Especialidade" e devolve o id gerado pela API. */
  async criar(): Promise<string> {
    const resposta = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/especialidades$/.test(new URL(r.url()).pathname),
    );
    await this.page.getByRole('button', { name: 'Criar Especialidade' }).click();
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
