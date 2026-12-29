# Limitações das APIs de preparação e limpeza

Lista viva (spec §4.4). Só entra como fato o que foi confirmado contra a API em execução.

| Entidade | Situação | Confirmado? |
|---|---|---|
| Sala | `DELETE salas/{id}` remove fisicamente a linha de `cfg_sala_atendimento` (conferido no banco local em 2026-12-29). Sem resíduo nessa tabela. | Sim |
| Especialidade, Motivo de agendamento | Só ativar/inativar observado no front. | Não |
| Unidade, Paciente, Usuário, Conta, Agendamento | Remoção a levantar (o front de Unidade declara `DELETE unidades/{id}`, ausente na tabela da spec §4.4). | Não |
| Financeiro | Cobrança com `DELETE`/cancelamento; pagamento só estorno; caixa não se apaga. | Não |
