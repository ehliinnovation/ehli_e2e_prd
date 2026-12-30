# Limitações das APIs de preparação e limpeza

Lista viva (spec §4.4). Só entra como fato o que foi confirmado contra a API em execução.

| Entidade | Situação | Confirmado? |
|---|---|---|
| Sala | `DELETE salas/{id}` remove fisicamente a linha de `cfg_sala_atendimento` (conferido no banco local em 2026-12-29). Sem resíduo nessa tabela. | Sim |
| Especialidade | Sem `DELETE` no Swagger (conferido em 2026-12-29). A limpeza inativa via `PATCH especialidades/{id}/situacao`; os registros `E2E-*` ficam no banco como resíduo conhecido. | Sim |
| Tipo de atendimento | Sem `DELETE` no Swagger (conferido em 2026-12-29). Inativado via `PATCH tipos-atendimento/{id}/situacao`; fica como resíduo conhecido. | Sim |
| Motivo de agendamento | Só ativar/inativar observado no front. | Não |
| Unidade, Paciente, Usuário, Conta, Agendamento | Remoção a levantar (o front de Unidade declara `DELETE unidades/{id}`, ausente na tabela da spec §4.4). | Não |
| Financeiro | Cobrança com `DELETE`/cancelamento; pagamento só estorno; caixa não se apaga. | Não |

## Defeitos que bloqueiam cenários

| Onde | Defeito | Cenários pendentes |
|---|---|---|
| Front em Docker (`ehli-app`) | `/api/tiss/dominios` roda no servidor do Next e chama `localhost:8080`, inacessível de dentro do container: responde 500 e as listas de CBO e Conselho ficam vazias (visto em 2026-12-29). | ESP-C2, ESP-C3, ESP-C4 |
