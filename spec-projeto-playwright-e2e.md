---
status: proposta
ms: []
solicitante: front
data: 2026-12-22
revisao: 2
---

# Spec de projeto — Automação E2E com Playwright (Ehli)

Escopo de criação de um **novo repositório** de testes end-to-end, `ehli_e2e_prd` (nome inicial, padrão dos projetos Ehli), separado de `ehli_app_prd` (front) e do back. Duas frentes: **Cadastros** (CRUD de cada entidade) e **Jornadas** (fluxos ponta a ponta entre módulos).

> **Revisão 2** — incorpora a revisão de escopo (nome, `src/flows`, isolamento por ID, 1 worker inicial, J-15…J-21, mocks reavaliados, primeira entrega vertical, CI entre repos). Mudanças em relação à revisão 1 estão marcadas com **[R2]**.

## 1. Objetivo e não-objetivos

**Objetivo**
- Detectar regressão nos fluxos críticos da clínica antes de publicar.
- Servir de documentação executável das jornadas.
- Validar **regra de negócio, persistência, transições de situação e efeitos financeiros** — não só a interação com a tela **[R2]**.
- Rodar local e em CI contra homologação.

**Não-objetivos (v1)**
- Carga/performance, acessibilidade, visual regression.
- Testes unitários/componente (ficam no front).
- Alterar front ou back apenas para fazer um teste passar, sem demanda própria **[R2]** (ver §10).

## 2. Stack e estrutura

- Playwright Test + TypeScript, Node LTS, `npm`.
- Relatório HTML + JUnit (CI); trace/vídeo/screenshot só em falha (`retain-on-failure`).
- Navegador v1: Chromium. Firefox/WebKit fora de escopo.
- Locale `pt-BR`, timezone `America/Sao_Paulo`, viewport 1440×900.

```
ehli_e2e_prd/
  playwright.config.ts
  .env.example                 # BASE_URL, API_URL, USUARIO_ID …
  src/
    fixtures/                  # test.extend: sessão, rastreador de recursos, limpeza
    pages/                     # Page Objects (1 por tela/diálogo, criados sob demanda)
    components/                # wrappers de UI repetidos (Tabela, ComboBusca, Modal…) — só quando a repetição aparecer
    flows/                     # [R2] fluxos de negócio reutilizáveis entre jornadas
    api/                       # chamadas HTTP de preparação, conferência e limpeza
    data/                      # factories + geradores CPF/CNPJ
    support/                   # esperas, formatadores pt-BR, tags
  tests/
    cadastros/<entidade>.spec.ts
    jornadas/<jornada>.spec.ts
    smoke/smoke.spec.ts
  docs/                        # catálogo de cenários, limitações de API (§4.4)
```

**`src/flows` [R2]** — funções que compõem passos de negócio usados por mais de uma jornada, ex.: `abrirCaixa`, `criarAgendamento`, `registrarChegada`, `receberCobranca`. Regras:
- Um flow é uma **função** que recebe `page`/contexto e parâmetros e devolve ids/dados úteis; sem hierarquia de classes.
- Só nasce quando **duas** jornadas precisam do mesmo trecho (regra dos dois usos). Antes disso, o código fica no próprio spec.
- Flow usa Page Objects para UI e `src/api` para pré-condição; não contém asserções de negócio da jornada (essas ficam no spec).

**Anti-complexidade [R2]**: sem classes base genéricas, sem camadas "service/manager", sem DSL própria. Page Objects e componentes são criados **quando a implementação mostrar a necessidade**, não de antemão.

## 3. Princípios

1. **Independência**: cada teste roda sozinho, em qualquer ordem, e pode ser executado individualmente (`playwright test -g "J-01"`).
2. **Pré-condição por API, objeto do teste por UI**; a asserção final confere UI **e** o estado persistido (API).
3. **Seletores**: `getByRole`/`getByLabel` primeiro; `data-testid` apenas onde não houver alternativa semântica (§10).
4. **Sem `waitForTimeout`**: esperar resposta de rede ou estado visível.
5. **Tags**: `@smoke`, `@cadastro`, `@jornada`, `@financeiro`, `@simulado`, `@wip`; execução seletiva por cadastro, jornada, módulo ou tag (§8).
6. **Idioma**: nomes de teste/docs em pt-BR; domínio em português no código.
7. **Simplicidade e legibilidade acima de reaproveitamento esperto** **[R2]**.

## 4. Ambiente, isolamento e massa de dados **[R2]**

### 4.1 Ambiente
- Testes que **alteram dados** rodam somente em **homologação ou tenant dedicado**; nunca em produção. O projeto recusa subir se `BASE_URL`/`API_URL` casar com lista de hosts de produção (guarda no `globalSetup`).

### 4.2 Identificação e rastreio dos recursos
- Todo registro criado leva o nome `E2E-<runId>-<cenário>-<seq>` (runId único por execução; cenário = id do teste, ex.: `J01`).
- A fixture `rastreador` **registra o id de cada recurso criado** (tipo + id + dependências) no momento da criação, seja por API ou capturado da resposta da UI.
- **Limpeza por ID**, na ordem inversa de dependência (filhos antes de pais), em fixture com `use` — roda mesmo em falha.
- **Proibido** limpeza em massa baseada apenas no prefixo. O prefixo serve para **identificar** (inspeção manual, relatório de órfãos), não para apagar. Órfãos de execuções interrompidas são **listados** por script de relatório e tratados com revisão humana.
- Recurso que **não pode ser apagado** (só inativado, ou com efeito financeiro/auditoria) é inativado/cancelado pelo caminho oficial da API; se nem isso for possível, fica registrado como "resíduo conhecido" em `docs/limitacoes-api.md` (§4.4).

### 4.3 Seed global
- Somente **dados de referência que nenhum teste modifica** (ex.: unidade-base, especialidade, tipo de atendimento, convênio-base, usuário-base). Idempotente, em `globalSetup`.
- Tudo o que o teste altera (agenda, paciente, caixa, conta, guia, pacote…) é **criado pelo próprio teste**.

### 4.4 Limitações das APIs de preparação/limpeza
Levantamento preliminar a partir dos clientes RTK do front (**confirmar no backend** antes da fase 0; backend não está nos repositórios locais):

| Entidade | Remoção/inativação observada no front |
|---|---|
| Agenda, Sala, Pacote, Procedimento, Modelo de documento, Config. prontuário | `DELETE` |
| Convênio, Profissional | `DELETE` + `PATCH` (ativar/inativar) |
| Especialidade, Motivo de agendamento | `PATCH` (ativar/inativar), sem `DELETE` observado |
| Unidade, Paciente, Usuário, Conta, Agendamento | **não identificado** `DELETE`; levantar |
| Financeiro (cobrança, pagamento, caixa, sangria, depósito) | cobrança com `DELETE`/cancelamento; pagamento só estorno; **caixa/sessão não se apaga** (fechamento) |

Consequências: (a) entidades sem remoção deixam **resíduo** em homologação → exigir tenant dedicado ou rotina de reset do ambiente (decisão do back); (b) cada lacuna vira `backend-spec-*.md` no repo de docs, nunca contorno silencioso no teste; (c) `docs/limitacoes-api.md` no repo E2E mantém a lista viva.

### 4.5 Autenticação **[R2]**
Hoje não há auth real (usuário padrão interino via `NEXT_PUBLIC_USUARIO_PADRAO_ID`; API sem checagem de permissão). v1 roda sem login. A arquitetura já nasce preparada: fixture `sessao(perfil)` com perfil default `admin`; quando houver auth, `storageState` por perfil (admin, recepção, profissional, financeiro, ...) gerado em `globalSetup`, sem reescrever specs.

### 4.6 Relógio
Regras de data/hora (agenda, vencimento) usam `page.clock` ou datas relativas a "hoje"; nunca datas absolutas.

## 5. Paralelismo e estabilidade **[R2]**

1. **Início com `workers: 1`** em local e CI.
2. Evoluir para paralelo **por arquivo** somente após: (a) isolamento comprovado (suíte passa 20× seguidas com 1 worker e depois com 2), (b) nenhum teste depender de recurso mutável compartilhado.
3. **Jornadas financeiras** (J-07, J-08, J-09, J-11, J-18, J-19, J-20): cada teste cria **sua própria** unidade-de-trabalho — caixa/sessão, conta financeira, cofre, conta/paciente — e nunca reutiliza caixa aberto, conta ou cofre de outro teste. Se o modelo permitir só **um caixa aberto por operador/unidade**, o teste usa operador/unidade próprios ou o grupo roda `serial` em projeto separado até haver isolamento.
4. **Flaky**: causa raiz primeiro (espera, dado, corrida de rede). `retries` local 0; CI no máximo 1, **só para evidência** (o relatório marca "passou no retry" como falha-a-investigar). Teste intermitente vai a `@wip` com issue e prazo; retry não é solução.

## 6. Frente 1 — Cadastros

Cada entidade tem um spec. A **matriz base C1–C8** é aplicada **somente aos cenários pertinentes às regras da entidade [R2]**; operação que o sistema não suporta **não é forçada** (sem teste de exclusão onde só há inativação, sem reativação onde não existe, sem duplicidade onde não há restrição).

| # | Cenário | Observação |
|---|---|---|
| C1 | Listar: carrega, pagina, busca | quando houver lista |
| C2 | Criar com obrigatórios mínimos → aparece na lista | @smoke |
| C3 | Criar com todos os campos → reabrir e conferir persistência | |
| C4 | Validação de obrigatórios/formatos (CPF/CNPJ/e-mail/telefone) | só campos que a tela valida |
| C5 | Duplicidade (documento/código único) | **só se a regra existir** (confirmar na API) |
| C6 | Editar → persiste após recarregar | |
| C7 | Inativar/reativar **ou** excluir | **conforme o que a entidade suporta** (§4.4) |
| C8 | Cancelar/fechar sem salvar não grava | quando houver modal/sidecard |

Cada spec de entidade declara no topo quais C# se aplicam e por quê (1 linha), para evitar cobertura "de fachada".

**Catálogo de entidades** (rotas em `src/app/(control-panel)`; confirmar nomes finais)
| Entidade | Origem | Específicos além da matriz base |
|---|---|---|
| Unidade | configuracao-geral/unidade | abas Caixa e Formas de pagamento; endereço |
| Profissional | configuracao-geral/profissional | especialidade, unidade, conselho; usado como Profissional Solicitante |
| Especialidade | configuracao-geral/especialidade | — |
| Sala | configuracao-geral/sala | vínculo com unidade |
| Convênio | configuracao-geral/convenio | pacote de convênio; contratado solicitante independente do convênio |
| Procedimento | configuracao-geral/procedimento | valor por convênio; despesas |
| Pacote | configuracao-geral/pacote | procedimentos/despesas do pacote; seriado |
| Tipo de atendimento | configuracao-geral/tipo-atendimento | — |
| Motivo de agendamento | configuracao-geral/motivo-agendamento | — |
| Modelo de documento | configuracao-geral/modelo-documento | placeholders |
| Config. de prontuário | configuracao-geral/prontuario | — |
| Usuário | configuracao-geral/usuario | unidades permitidas; perfil (quando houver auth) |
| Agenda | configuracao-geral/agenda | grade, encaixe, vínculos |
| Paciente | paciente (`/novo`, lista, detalhe) | CPF, responsável, convênio/carteirinha, contato |
| Conta | conta | vínculo com paciente |
| Fornecedor | financeiro/fornecedores | CNPJ/CPF |
| Cartões e dispositivos | financeiro/cartoes | taxas por bandeira/parcela |
| Formas de pagamento (unidade) | financeiro/formas-pagamento | política por unidade |
| Contas financeiras, categorias, centros de custo | financeiro/configuracoes | hierarquia |
| Catálogo de mensagens | parametrizacao-geral / whatsapp | rascunho → publicação; templates da plataforma **read-only** |

## 7. Frente 2 — Jornadas

Cada jornada atravessa módulos. Estrutura: **Dado** (seed/API) → **Quando** (passos UI via flows) → **Então** (UI **+** conferência por API: persistência, transição de situação, efeitos financeiros) **[R2]**. Coluna **Integração** = classificação da §9.

| ID | Jornada | Passos-chave e o que se valida | Integração | Tag |
|---|---|---|---|---|
| J-01 | Paciente novo → agendamento | cadastrar paciente → calendário → unidade/agenda → agendar (tipo, convênio, procedimento) → aparece no calendário; agendamento persistido com situação inicial | integrada | smoke |
| J-02 | Reagendar / cancelar | remarcar em horário livre; cancelar com motivo; histórico do agendamento registra cada transição | integrada | |
| J-03 | Conflito de agenda | horário ocupado/bloqueado → bloqueio/aviso conforme regra; encaixe | integrada | |
| J-04 | Chegada e sala de espera | marcar chegada → sala de espera → filtros unidade/agenda → chamar (chamada persistida) → atendimento; situação transita corretamente | integrada | smoke |
| J-05 | Atendimento e prontuário | iniciar → preencher prontuário/documento → finalizar → histórico do paciente | integrada | |
| J-06 | Guia TISS (convênio) | criar/editar guia em modal; profissional solicitante (buscar; se não achar, cadastrar em modal); campos por tipo de guia; persistência | integrada | |
| J-07 | Cobrança e recebimento à vista (particular) | cobrança na conta → receber → recibo sob demanda → parcela quitada; **efeito**: movimento no caixa e saldo da conta | confirmar (§9) | @financeiro |
| J-08 | Ciclo do caixa | abrir caixa → receber → fechar → divergência (jornada de divergência) → resolução; totais da prévia batem com movimentos | confirmar (§9) | @financeiro |
| J-09 | Recebimento em cartão e cheque | cartão (snapshot de taxas) e cheque → **recebíveis** gerados com valor líquido e datas corretos | confirmar (§9) | @financeiro |
| J-10 | Faturamento de convênio — emissão | atendimentos de convênio → guias → fatura/lote → situação; (retorno e glosa em J-20) | simulada | @financeiro @simulado |
| J-11 | Contas a pagar | fornecedor → conta a pagar → pagar (saída de caixa/conta) → baixa; recorrentes | confirmar (§9) | @financeiro |
| J-12 | Mensageria WhatsApp | publicar mensagem no catálogo → consulta; envio de **texto** em conversa existente (MS não envia template) | integrada c/ stub do limite externo | @wip |
| J-13 | Configuração inicial de clínica | unidade → sala → especialidade → profissional → agenda → convênio → procedimento | integrada | |
| J-14 | Permissões por perfil | **(a)** visibilidade de menus/ações no front; **(b)** autorização efetiva no back (chamada direta sem permissão → 403) | depende de auth | @wip |
| J-15 | **Agendamento de pacotes e procedimentos [R2]** | agendar procedimento avulso e pacote (decomposto em componentes); procedimentos repetidos; despesas do pacote; **conta** reflete itens e valores; convênio restrito por agenda | integrada | |
| J-16 | **Controle de sessões [R2]** | pacote/procedimento seriado → planejar sessões → realizar (consome saldo) → cancelar (devolve) → **falta** (regra de falta em sessão seriada) → **retorno à pendência**; `saldoSessoes` consistente a cada passo | integrada | |
| J-17 | **Fechamento do dia e protocolo de guias [R2]** | recepção: controles do dia (agendamento, faturamento, profissional) → guias pendentes → destino (faturamento/profissional) → **gerar protocolo**; pendência bloqueia/libera finalização; situação do controle (PENDENTE/ADIADO/FINALIZADO) | integrada (`/api/fechamento-dia`) | |
| J-18 | **Cobrança parcelada e múltiplas formas [R2]** | cobrança parcelada/personalizada; receber 1 parcela com 2+ formas (dinheiro + cartão + …); desconto; **soma das formas = valor**; parcelas restantes em aberto; estorno | confirmar (§9) | @financeiro |
| J-19 | **Sangrias, depósitos, transferências e confirmação [R2]** | sangria do caixa → comprovante → transferência/depósito ao cofre → **confirmação de recebimento** pelo destino → extrato/custódia do cofre; transferência entre cofres; saldos origem/destino fecham | confirmar (§9) | @financeiro |
| J-20 | **Recebimento de convênio, glosas e recursos [R2]** | lote enviado → retorno com pagamento parcial → **glosa** → recurso → pagamento do recurso; situações da guia (ENVIADA→GLOSADA→PAGA) e valores glosado/aprovado/pago | simulada (front-only hoje) | @financeiro @simulado |
| J-21 | **Isolamento entre unidades [R2]** | usuário com unidades permitidas A e B: dados e operações de A não aparecem/alteram B (agenda, sala de espera, caixa, contas, formas de pagamento); troca de unidade; unidade não permitida → negado (UI e API) | integrada | |

**Sobreposições tratadas [R2]** (cada cenário vive em **um** lugar; os demais só reutilizam via flow):
- J-07 = recebimento **à vista**; **J-18** = parcelado + múltiplas formas; J-09 = especificidades de **cartão/cheque** (taxa, recebível). Os três usam o flow `receberCobranca`, sem repetir asserções.
- J-08 = **abrir/receber/fechar/divergência**; **J-19** = **sangria/depósito/transferência/confirmação**. J-08 só chama o flow de sangria se precisar de saldo.
- J-10 = **emissão** (guia→fatura/lote); **J-20** = **retorno** (pagamento, glosa, recurso); **J-17** = fechamento **na recepção** que gera o protocolo.
- J-02/J-05 cobrem o ciclo do agendamento; **J-16** cobre só a **sessão seriada** (saldo, falta, pendência).
- J-14 (permissão) e **J-21** (unidade) são distintos: J-21 independe de auth real (usa unidades permitidas); J-14 espera perfis.

## 8. Convenções, CI e versionamento

**Código**
- `test.describe('J-16 · Controle de sessões', …)`; um `test.step` por passo de negócio.
- Page Objects expõem ações de negócio, não cliques soltos; criados sob demanda.
- Factories com sobrescrita parcial: `novoPaciente({ convenio })`.

**Execução seletiva**: `--grep @smoke`, `-g "J-04"`, por arquivo (`tests/cadastros/paciente.spec.ts`), por módulo (pastas/tags `@financeiro`, `@agenda`), por tag. Scripts `npm run e2e:smoke | e2e:cadastros | e2e:jornadas | e2e:financeiro`.

**Integração entre repositórios [R2]** (repos em GitHub `ehliinnovation/*`; confirmar)
- Workflow de E2E em `ehli_e2e_prd` com gatilhos: `workflow_dispatch` (manual, com tag/jornada), `schedule` (noturno, suíte completa), `repository_dispatch` disparado por front e back após deploy em homologação (carrega SHA/versão do que foi publicado).
- Fluxo sugerido: PR no front/back → deploy em homologação → dispara `@smoke` → resultado como status check no PR do repo de origem. Merge bloqueado por `@smoke` só após a suíte provar estabilidade (>20 execuções limpas).
- E2E sempre contra **homologação já implantada**; nenhum repo constrói o outro.
- Versão do app testada registrada no relatório (SHA do front e do back).

**Relatórios e evidências**: HTML do Playwright, JUnit, traces/vídeos/screenshots de falha, `runId` e lista de recursos criados/limpos/resíduos como artefato.

**Versionamento**: um commit **por etapa validada** (suíte da etapa verde) e push em seguida, mensagens em pt-BR; branch por fase; documentação (`docs/`, esta spec) atualizada no mesmo commit que muda o comportamento.

## 9. Integrações e mocks — reavaliação do Financeiro **[R2]**

Verificado no código do front (2026-12-22):

| Área | Situação encontrada |
|---|---|
| Cobranças, recebimento, recibo, caixa, sangrias/depósitos, cofre, contas a pagar, cartões, formas de pagamento, recebíveis, conciliação, configurações | O front chama **endpoints reais** (`financeiro/...`, `contas/{id}/financeiro/...`). Existe um **servidor simulado local** (`financeiro/mock/servidorMock.ts`) plugado no `apiService`, ativo **somente** com `NODE_ENV≠production` **e** `NEXT_PUBLIC_FINANCEIRO_MOCK=1`. Desligado, tudo vai à API. |
| Faturas, guias e protocolos do Financeiro | **Front-only**: estado local (`financeiro/faturas/mock/store.ts`), sem chamada de API. |
| Fechamento do dia (`dashboards/unidade/tabs/fechamento`) | **API real** (`/api/fechamento-dia`). |
| Agendamento, sessões, pendências, guias do agendamento, TISS | **API real**. |

**Pendente de verificação no backend**: as specs `backend-spec-fin-api-*` estão como **proposta**; só é possível afirmar que os endpoints financeiros existem e funcionam depois de sondar a homologação. **Não se assume** "mock" nem "integrado" sem prova.

**Classificação por jornada (obrigatória antes de implementar cada uma)**
1. **Sonda**: chamada de verificação do endpoint-chave contra a homologação (`GET` seguro). 404/501 ⇒ não integrada.
2. Resultado grava `integrada` | `simulada` | `parcial` em `docs/classificacao-jornadas.md` e define a tag: `@simulado` marca testes que dependem do servidor simulado do front ou de fluxo só-front.
3. **Testes integrados** rodam com `NEXT_PUBLIC_FINANCEIRO_MOCK` desligado (a build testada é a de homologação, sem flag).
4. **Testes simulados** são separados (projeto Playwright próprio `simulado`, nunca no `@smoke` nem no gate de merge), validam o protótipo e serão **reescritos** na integração.
5. **Mocks no E2E só nos limites externos** (Meta/WhatsApp, adquirente/operadora de cartão, banco/OFX, SEFAZ/operadora de convênio, envio de e-mail). Nunca se intercepta a API interna da Ehli para "fazer passar" — isso esconderia falha real.

## 10. Diretrizes de validação prévia e limites de atuação **[R2]**

Antes de implementar qualquer cadastro/jornada:
- Conferir **rota, tela, contrato de API e regra de negócio** no front (`ehli_app_prd`), nas specs (`ehli_docs_prd`) e, quando existir acesso, no backend.
- **Não presumir** funcionalidade inexistente; se o cenário depende de algo que não existe, o item vira lacuna documentada (§4.4/§9), não teste forçado.
- **Não alterar front ou back apenas para fazer teste passar.** Pedidos de testabilidade (`data-testid`, `role="alert"`, modo sem animação) são **demandas formais e justificadas**, abertas à parte e priorizadas pelo time do front, não pré-requisito silencioso.
- Lacunas de backend viram `backend-spec-*.md` (regra do projeto), não contorno.

Lista inicial de pedidos de testabilidade (somente se `getByRole`/`getByLabel` não bastarem): id da linha em tabelas; botões salvar/cancelar de modais; combo com busca; toasts; cartões da sala de espera; eventos do calendário.

## 11. Estratégia de implementação — primeira entrega vertical **[R2]**

Não se espera concluir todos os cadastros para começar jornadas. A ordem é uma **fatia vertical fina**, do zero à evidência:

| Etapa | Entrega | Critério de aceite |
|---|---|---|
| 1 | **Fundação**: repo `ehli_e2e_prd`, config (1 worker), `.env.example`, guarda anti-produção, fixture `rastreador` + limpeza por ID, `src/api` mínimo, 1 teste-exemplo (cria e remove um recurso) | `npx playwright test` verde; recurso criado é removido por ID |
| 2 | **Cadastros e dados necessários às primeiras jornadas**: apenas o que J-01/J-04 exigem (unidade, especialidade, sala, profissional, agenda, convênio/procedimento, tipo de atendimento) — via seed de referência e/ou spec de cadastro enxuto | seed idempotente; C2/C3/C6 dos cadastros usados |
| 3 | **Cadastro de paciente** (matriz aplicável) | spec verde, sem resíduo não documentado |
| 4 | **Jornada de agendamento** (J-01) | passa isolada e 20× seguidas |
| 5 | **Chegada e sala de espera** (J-04) | idem; tolera atraso do polling (SignalR virá depois) |
| 6 | **Validação de relatórios e evidências**: HTML, JUnit, traces, lista de recursos criados/limpos/resíduos, SHA do app; execução seletiva por tag/jornada funcionando | artefatos legíveis no CI |
| 7 | **Consolidação** dos componentes e flows realmente repetidos (regra dos dois usos); primeiro `docs/limitacoes-api.md` e `docs/classificacao-jornadas.md` | refatoração sem mudar comportamento |

Cada etapa fecha com **commit + push** após validada (§8). **Depois da etapa 7**, ampliar gradualmente: demais cadastros → J-02, J-03, J-05, J-13, J-15, J-16 → convênio (J-06) e fechamento (J-17) → financeiro integrado (J-07, J-08, J-18, J-19, J-11, J-09) → J-21 → paralelismo (§5) → simulados (J-10, J-20) e dependentes de auth (J-14) por último.

## 12. Riscos e premissas (a confirmar)

| # | Tema | Premissa / risco |
|---|---|---|
| P1 | Ambiente | Homologação isolável ou tenant dedicado (**decisão do back**). |
| P2 | Auth | Sem auth real; suíte nasce sem login e preparada para perfis (§4.5). |
| P3 | Limpeza | Várias entidades sem remoção ⇒ resíduo (§4.4); exige tenant dedicado ou reset de ambiente. |
| P4 | Financeiro | Existência real dos endpoints a provar por sonda (§9); faturas/glosas são front-only. |
| P5 | Tempo real | Sala de espera em polling interino; asserções toleram atraso. |
| P6 | WhatsApp | Sem envio a terceiros; limite externo com stub/sandbox. |
| P7 | UI em evolução | Financeiro muda rápido; jornadas financeiras entram só após a etapa 7. |
| P8 | Um caixa por operador | Se for regra, restringe paralelismo financeiro (§5.3). |
| P9 | Projeto existente | `teste_app/e2e/whatsapp-flow.spec.ts` já usa Playwright para o **simulador de WhatsApp**; permanece independente. Reaproveitar só convenções de config, sem fundir os projetos. |

## 13. Critérios de aceite do projeto

1. Repo `ehli_e2e_prd` executável com `npm i && npx playwright test` apontando para `.env`.
2. Todo teste independente e executável individualmente; recursos criados limpos **por ID**; resíduos documentados.
3. Nenhuma limpeza em massa por prefixo.
4. Cada jornada com classificação `integrada|simulada|parcial` registrada.
5. Jornadas validam regra de negócio, persistência, transições e efeitos financeiros — não só UI.
6. Execução seletiva por cadastro, jornada, módulo e tag; relatórios e evidências no CI com versão (SHA) do app testado.
7. 1 worker até isolamento comprovado; sem retries como solução de flaky.
8. `docs/` e esta spec atualizados a cada etapa; commit/push por etapa validada.

## 14. Pontos em aberto (decidir antes da etapa 1)

1. Homologação/tenant dedicado: existe? quem provisiona e **reseta**?
2. Backend: endpoints de remoção/inativação por entidade (§4.4) e se há **um caixa aberto por operador/unidade**.
3. Quais endpoints financeiros já estão implantados na homologação (sonda §9).
4. Segredos/URL no CI e GitHub Actions como orquestrador (§8).
5. Regra de duplicidade por entidade (para aplicar ou não o C5).
