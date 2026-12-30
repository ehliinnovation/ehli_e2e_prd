import type { Page } from '@playwright/test';

const ROTA = '/configuracao-geral/profissional/gestao-profissionais';

export class ProfissionalPage {
  constructor(readonly page: Page) {}

  private readonly texto = (nome: string) => this.page.getByRole('textbox', { name: nome, exact: true });

  readonly nome = () => this.texto('Nome *');
  readonly cpf = () => this.texto('CPF *');
  readonly nascimento = () => this.page.getByLabel('Data de Nascimento');
  readonly cns = () => this.texto('CNS');
  readonly rqe = () => this.texto('RQE');
  readonly registro = () => this.texto('Registro');
  readonly sexo = () => this.page.getByRole('combobox', { name: /^Sexo/ });
  readonly especialidade = () => this.page.getByRole('combobox', { name: /^Especialidade/ });
  readonly conselho = () => this.page.getByRole('combobox', { name: /^Conselho/ });
  readonly uf = () => this.page.getByRole('combobox', { name: /^UF/ });
  readonly endereco = () => this.texto('Endereço');
  readonly numero = () => this.texto('Número');
  readonly cidade = () => this.texto('Cidade');
  readonly celular = () => this.page.getByRole('textbox', { name: /^Celular/ });
  readonly telefone = () => this.page.getByRole('textbox', { name: /^Telefone/ });
  readonly email = () => this.page.getByRole('textbox', { name: /^E-mail/ });
  readonly ativo = () => this.page.getByRole('checkbox', { name: /^(Ativo|Inativo)$/ });
  readonly unidade = (nome: string) => this.page.getByRole('checkbox', { name: nome, exact: true });
  readonly linha = (texto: string) => this.page.getByRole('row').filter({ hasText: texto });

  async abrirLista(): Promise<void> {
    await this.page.goto(ROTA);
  }

  async abrirNovo(): Promise<void> {
    await this.abrirLista();
    await this.page.getByRole('button', { name: 'Novo Profissional' }).click();
    await this.nome().waitFor();
  }

  async abrirEdicao(id: string): Promise<void> {
    await this.page.goto(`${ROTA}/${id}`);
  }

  async aba(nome: 'Dados Básicos' | 'Endereço e Contato'): Promise<void> {
    await this.page.getByRole('tab', { name: nome }).click();
  }

  async pesquisar(termo: string): Promise<void> {
    await this.page.getByPlaceholder('Pesquisar por nome, CPF, registro ou RQE...').fill(termo);
  }

  async selecionar(campo: 'sexo' | 'especialidade' | 'uf', opcao: string): Promise<void> {
    await this[campo]().click();
    await this.page.getByRole('option', { name: opcao, exact: true }).click();
  }

  async clicarCriar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Criar Profissional' }).click();
  }

  /** Cria e devolve o id assim que a API responde, para o registro ser rastreado de imediato. */
  async criar(): Promise<string> {
    const resposta = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/profissionais$/.test(new URL(r.url()).pathname),
    );
    await this.clicarCriar();
    const recebida = await resposta;
    if (!recebida.ok()) throw new Error(`POST profissionais: HTTP ${recebida.status()} ${await recebida.text()}`);
    return ((await recebida.json()) as { id: string }).id;
  }

  async aguardarLista(): Promise<void> {
    await this.page.waitForURL(`**${ROTA}`);
  }

  /** Na edição a tela não volta para a lista: só mostra o aviso de sucesso. */
  async salvar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await this.page.getByText('Profissional salvo com sucesso!').waitFor();
  }

  async voltar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Voltar' }).click();
    await this.aguardarLista();
  }
}
