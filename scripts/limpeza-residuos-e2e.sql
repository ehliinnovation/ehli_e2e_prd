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

-- Profissionais (antes das especialidades, que podem estar vinculadas a eles) -
-- Vínculos do próprio profissional (unidades, especialidades, acesso) saem em cascata.
CREATE TEMP TABLE alvo_profissional ON COMMIT DROP AS
SELECT p.id_profissional, p.nome_completo,
       (   EXISTS (SELECT 1 FROM atd_anamnese_modelo x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_atendimento x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_conta_guia x WHERE x.id_contratado_solicitante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_conta_guia x WHERE x.id_profissional_solicitante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_conta_guia_procedimento x WHERE x.id_profissional_executante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_convenio x WHERE x.executante_profissional_id = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_documento_clinico x WHERE x.profissional_id = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_documento_clinico x WHERE x.atualizado_por = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_documento_clinico_modelo x WHERE x.profissional_id = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_prescricao x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_profissional_solicitante x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM atd_solicitacao_exame x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM cfg_agenda x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM cfg_evento_profissional x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM cfg_prescricao_modelo x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM cfg_solicitacao_modelo x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM cfg_usuario_sistema x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM fch_adiamento x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM fch_protocolo x WHERE x.id_profissional = p.id_profissional)
        OR EXISTS (SELECT 1 FROM old_atd_conta_guia x WHERE x.id_solicitante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM old_atd_guia x WHERE x.id_contratado_solicitante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM old_atd_guia x WHERE x.id_profissional_executante = p.id_profissional)
        OR EXISTS (SELECT 1 FROM old_atd_guia x WHERE x.id_profissional_solicitante = p.id_profissional)
       ) AS em_uso
FROM cfg_profissional p
WHERE p.nome_completo ~ '^E2E-[a-z0-9]+-PROF-';

SELECT * FROM alvo_profissional ORDER BY em_uso, nome_completo;

DELETE FROM cfg_profissional p
USING alvo_profissional a
WHERE p.id_profissional = a.id_profissional AND NOT a.em_uso
RETURNING p.id_profissional, p.nome_completo;

-- Convênios -------------------------------------------------------------------
-- Planos, vínculos e configurações de guia saem em cascata; o histórico não.
CREATE TEMP TABLE alvo_convenio ON COMMIT DROP AS
SELECT c.id_convenio, c.nome,
       (   EXISTS (SELECT 1 FROM atd_paciente_convenio x WHERE x.id_convenio = c.id_convenio)
        OR EXISTS (SELECT 1 FROM cfg_agenda_convenio x WHERE x.id_convenio = c.id_convenio)
        OR EXISTS (SELECT 1 FROM agd_conta x WHERE x.id_convenio = c.id_convenio)
        OR EXISTS (SELECT 1 FROM fin_titulo x WHERE x.id_convenio = c.id_convenio)
        OR EXISTS (SELECT 1 FROM fin_pagamento x WHERE x.id_convenio = c.id_convenio)
        OR EXISTS (SELECT 1 FROM "OlD_atd_conta" x WHERE x.id_convenio = c.id_convenio)
       ) AS em_uso
FROM atd_convenio c
WHERE c.nome ~ '^E2E-[a-z0-9]+-CONV-';

SELECT * FROM alvo_convenio ORDER BY em_uso, nome;

DELETE FROM cad_convenio_historico h
USING alvo_convenio a
WHERE h.id_convenio = a.id_convenio AND NOT a.em_uso;

DELETE FROM atd_convenio c
USING alvo_convenio a
WHERE c.id_convenio = a.id_convenio AND NOT a.em_uso
RETURNING c.id_convenio, c.nome;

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
