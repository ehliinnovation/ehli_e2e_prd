-- Limpeza manual dos resíduos E2E que a API não consegue remover.
-- Somente para banco LOCAL / de testes. Banco: ehli01_prime (PostgreSQL).
--
-- Como usar: rode como está (termina em ROLLBACK, nada é apagado), confira as
-- listas e, se estiverem corretas, troque o ROLLBACK final por COMMIT.
-- Não rode com a suíte em execução.
--
-- Registros E2E que estejam em uso (agenda, profissional, agendamento, conta,
-- centro de custo) NÃO são apagados.

BEGIN;

SET LOCAL search_path TO ehli01_prime;

-- Especialidades --------------------------------------------------------------
CREATE TEMP TABLE alvo_especialidade ON COMMIT DROP AS
SELECT e.id_especialidade, e.nome, e.is_ativo,
       (   EXISTS (SELECT 1 FROM cfg_profissional p               WHERE p.especialidade_principal_id = e.id_especialidade)
        OR EXISTS (SELECT 1 FROM cfg_profissional_especialidade x WHERE x.id_especialidade = e.id_especialidade)
        OR EXISTS (SELECT 1 FROM cfg_agenda_especialidade x       WHERE x.id_especialidade = e.id_especialidade)
        OR EXISTS (SELECT 1 FROM agd_agendamento x                WHERE x.id_especialidade = e.id_especialidade)
        OR EXISTS (SELECT 1 FROM agd_conta x                      WHERE x.id_especialidade = e.id_especialidade)
        OR EXISTS (SELECT 1 FROM fin_centro_custo_regra x         WHERE x.id_especialidade = e.id_especialidade)
       ) AS em_uso
FROM cfg_especialidade e
WHERE e.nome ~ '^E2E-[a-z0-9]+-ESP-'
  AND e.tipo = 'personalizada';

SELECT * FROM alvo_especialidade ORDER BY em_uso, nome;

DELETE FROM cfg_especialidade e
USING alvo_especialidade a
WHERE e.id_especialidade = a.id_especialidade AND NOT a.em_uso
RETURNING e.id_especialidade, e.nome;

-- Salas (só sobram se uma execução for interrompida) ---------------------------
CREATE TEMP TABLE alvo_sala ON COMMIT DROP AS
SELECT s.id_sala, s.nome,
       EXISTS (SELECT 1 FROM cfg_agenda a WHERE a.id_local_atendimento = s.id_sala) AS em_uso
FROM cfg_sala_atendimento s
WHERE s.nome ~ '^E2E-[a-z0-9]+-(SALA|FUNDACAO)-';

SELECT * FROM alvo_sala ORDER BY em_uso, nome;

DELETE FROM cfg_sala_atendimento s
USING alvo_sala a
WHERE s.id_sala = a.id_sala AND NOT a.em_uso
RETURNING s.id_sala, s.nome;

-- Tipos de atendimento --------------------------------------------------------
-- (os vínculos com tipos de documento são removidos em cascata)
CREATE TEMP TABLE alvo_tipo_atendimento ON COMMIT DROP AS
SELECT t.id_tipo_atendimento, t.descricao,
       (   EXISTS (SELECT 1 FROM cfg_agenda_tipo_atendimento x WHERE x.id_tipo_atendimento = t.id_tipo_atendimento)
        OR EXISTS (SELECT 1 FROM agd_agendamento x             WHERE x.id_tipo_atendimento = t.id_tipo_atendimento)
        OR EXISTS (SELECT 1 FROM agd_conta x                   WHERE x.id_tipo_atendimento = t.id_tipo_atendimento)
        OR EXISTS (SELECT 1 FROM fin_centro_custo_regra x      WHERE x.id_tipo_atendimento = t.id_tipo_atendimento)
        OR EXISTS (SELECT 1 FROM sch_execucao_item x           WHERE x.id_tipo_atendimento = t.id_tipo_atendimento)
       ) AS em_uso
FROM cfg_tipo_atendimento t
WHERE t.descricao ~* '^E2E-[a-z0-9]+-TAT-';

SELECT * FROM alvo_tipo_atendimento ORDER BY em_uso, descricao;

DELETE FROM cfg_tipo_atendimento t
USING alvo_tipo_atendimento a
WHERE t.id_tipo_atendimento = a.id_tipo_atendimento AND NOT a.em_uso
RETURNING t.id_tipo_atendimento, t.descricao;

ROLLBACK; -- troque por COMMIT depois de conferir
