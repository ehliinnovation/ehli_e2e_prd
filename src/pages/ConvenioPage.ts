import type { Page } from '@playwright/test';

const ROTA = '/configuracao-geral/convenio/gestao-convenios';

export class ConvenioPage {
  constructor(readonly page: Page) {}

  private readonly texto = (nome: string) => this.page.getByRole('textbox', { name: nome, exact: true });

  readonly nome = () => this.page.getByRole('combobox', { name: 'Nome do Convênio *' });
  readonly razaoSocial = () => this.texto('Razão Social');
  readonly cnpj = () => this.texto('CNPJ');
  readonly tipo = () => this.page.getByRole('combobox', { name: /^Tipo/ });
  readonly ans = () => this.texto('ANS');
  readonly observacoes = () => this.texto('Observações');
  readonly responsavel = () => this.texto('Nome do Responsável');
  readonly telefone = () => this.texto('Telefone');
  readonly email = () => this.texto('E-mail');
  readonly planoNome = () => this.page.getByPlaceholder('Nome do plano');
  readonly planoCodigo = () => this.page.getByPlaceholder('Código', { exact: true });
  readonly ativo = () => this.page.getByRole('checkbox', { name: /^(Ativo|Inativo)$/ });
  readonly linha = (texto: string) => this.page.getByRole('row').filter({ hasText: texto });

  async abrirLista(): Promise<void> {
    await this.page.goto(ROTA);
  }

  async abrirNovo(): Promise<void> {
    await this.abrirLista();
    await this.page.getByRole('button', { name: 'Novo Convênio' }).click();
    await this.nome().waitFor();
  }

  async abrirEdicao(id: string): Promise<void> {
    await this.page.goto(`${ROTA}/${id}`);
  }

  /** O nome é um campo livre com sugestões do catálogo: sair com Tab mantém o texto digitado. */
  async preencherNome(nome: string): Promise<void> {
    await this.nome().fill(nome);
    await this.nome().press('Tab');
  }

  async aba(nome: 'Dados Gerais' | 'Contato e Integração TISS'): Promise<void> {
    await this.page.getByRole('tab', { name: nome }).click();
  }

  async adicionarPlano(): Promise<void> {
    await this.page.getByRole('button', { name: 'Adicionar plano' }).click();
  }

  async pesquisar(termo: string): Promise<void> {
    await this.page.getByPlaceholder('Pesquisar por nome ou CNPJ...').fill(termo);
  }

  async clicarCriar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Criar Convênio' }).click();
  }

  /** Cria e devolve o id assim que a API responde. */
  async criar(): Promise<string> {
    const resposta = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/convenios$/.test(new URL(r.url()).pathname),
    );
    await this.clicarCriar();
    const recebida = await resposta;
    if (!recebida.ok()) throw new Error(`POST convenios: HTTP ${recebida.status()} ${await recebida.text()}`);
    return ((await recebida.json()) as { id: string }).id;
  }

  async aguardarLista(): Promise<void> {
    await this.page.waitForURL(`**${ROTA}`);
  }

  async salvar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await this.aguardarLista();
  }

  async voltar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Voltar' }).click();
    await this.aguardarLista();
  }
}
