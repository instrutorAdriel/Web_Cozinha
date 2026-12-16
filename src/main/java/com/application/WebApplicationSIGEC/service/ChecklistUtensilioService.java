package com.application.WebApplicationSIGEC.service;

import com.application.WebApplicationSIGEC.dto.ChecklistUtensilioItemDTO;
import com.application.WebApplicationSIGEC.model.*;
import com.application.WebApplicationSIGEC.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ChecklistUtensilioService {

    private static final Set<String> ESTADOS_VALIDOS = Set.of("PRONTO", "EM_MANUTENCAO", "DANIFICADO");

    private final UtensilioFichaRepository utensilioFichaRepository;
    private final ChecklistUtensilioRepository checklistRepository;
    private final UtensilioRepository utensilioRepository;
    private final TurmaRepository turmaRepository;
    private final CursoFichaRepository cursoFichaRepository;

    public ChecklistUtensilioService(UtensilioFichaRepository utensilioFichaRepository,
                                     ChecklistUtensilioRepository checklistRepository,
                                     UtensilioRepository utensilioRepository,
                                     TurmaRepository turmaRepository,
                                     CursoFichaRepository cursoFichaRepository) {
        this.utensilioFichaRepository = utensilioFichaRepository;
        this.checklistRepository = checklistRepository;
        this.utensilioRepository = utensilioRepository;
        this.turmaRepository = turmaRepository;
        this.cursoFichaRepository = cursoFichaRepository;
    }

    @Transactional(readOnly = true)
    public List<ChecklistUtensilioItemDTO> listarPorFichaETurma(Long fichaId, Long idTurma) {
        if (fichaId == null) {
            return List.of();
        }

        List<UtensilioFicha> itensDaReceita = utensilioFichaRepository.findByFichaId(fichaId);
        if (itensDaReceita.isEmpty()) {
            return List.of();
        }

        Long idCursoFicha = null;
        Map<Long, ChecklistUtensilio> ultimosPorUtensilio = Collections.emptyMap();

        if (idTurma != null) {
            Turma turma = turmaRepository.findById(idTurma).orElse(null);
            if (turma != null && turma.getCurso() != null) {
                CursoFicha cf = cursoFichaRepository
                        .findByCurso_IdAndFicha_Id(turma.getCurso().getId(), fichaId)
                        .orElse(null);

                if (cf != null) {
                    idCursoFicha = cf.getId();
                    ultimosPorUtensilio = checklistRepository.findUltimosAtivosPorCursoFicha(idCursoFicha)
                            .stream()
                            .filter(c -> c.getUtensilio() != null && c.getUtensilio().getId() != null)
                            .collect(Collectors.toMap(
                                    c -> c.getUtensilio().getId(),
                                    Function.identity(),
                                    (a, b) -> a.getId() >= b.getId() ? a : b
                            ));
                }
            }
        }

        final Long cfFinal = idCursoFicha;
        final Map<Long, ChecklistUtensilio> mapaHistorico = ultimosPorUtensilio;

        return itensDaReceita.stream()
                .map(uf -> ChecklistUtensilioItemDTO.from(
                        uf,
                        cfFinal,
                        uf.getUtensilio() != null ? mapaHistorico.get(uf.getUtensilio().getId()) : null
                ))
                .toList();
    }

    @Transactional
    public void registrarRetirada(Long idCursoFicha, List<Long> utensilioIds) {
        if (idCursoFicha == null) {
            throw new IllegalArgumentException("Vínculo curso/ficha (id_curso_ficha) não identificado.");
        }
        if (utensilioIds == null || utensilioIds.isEmpty()) {
            throw new IllegalArgumentException("Selecione pelo menos um utensílio para retirada.");
        }

        CursoFicha cursoFicha = cursoFichaRepository.findById(idCursoFicha)
                .orElseThrow(() -> new IllegalArgumentException("Vínculo curso_ficha não encontrado (ID: " + idCursoFicha + ")."));

        LocalDateTime agora = LocalDateTime.now();

        for (Long idUtensilio : utensilioIds) {
            Utensilio utensilio = utensilioRepository.findById(idUtensilio)
                    .orElseThrow(() -> new IllegalArgumentException("Utensílio não encontrado (ID: " + idUtensilio + ")."));

            Optional<ChecklistUtensilio> ultimoOpt = checklistRepository
                    .findFirstByCursoFicha_IdAndUtensilio_IdAndSituacaoOrderByIdDesc(idCursoFicha, idUtensilio, "A");

            if (ultimoOpt.isPresent()) {
                ChecklistUtensilio anterior = ultimoOpt.get();
                String estadoAtual = anterior.getEstadoAtual() != null ? anterior.getEstadoAtual() : "PRONTO";

                if (!"PRONTO".equalsIgnoreCase(estadoAtual)) {
                    throw new IllegalArgumentException(
                            "O utensílio '" + utensilio.getNomeUtensilio() + "' está como " + estadoAtual + " e não pode ser retirado.");
                }
                if (anterior.getDataHoraSaida() != null && anterior.getDataHoraEntrada() == null) {
                    throw new IllegalArgumentException(
                            "O utensílio '" + utensilio.getNomeUtensilio() + "' já está Em Uso.");
                }

                anterior.setSituacao("I");
                checklistRepository.save(anterior);
            }

            ChecklistUtensilio novo = new ChecklistUtensilio();
            novo.setCursoFicha(cursoFicha);
            novo.setUtensilio(utensilio);
            novo.setEstadoAnterior("PRONTO");
            novo.setEstadoAtual("PRONTO");
            novo.setDataHoraSaida(agora);
            novo.setDataHoraEntrada(null);
            novo.setObservacao("Retirado para aula");
            novo.setSituacao("A");

            checklistRepository.saveAndFlush(novo);
        }
    }

    @Transactional
    public void registrarDevolucao(Long idCursoFicha, List<Long> utensilioIds, String estadoAtual, String observacao) {
        if (idCursoFicha == null) {
            throw new IllegalArgumentException("Vínculo curso/ficha (id_curso_ficha) não identificado.");
        }
        if (utensilioIds == null || utensilioIds.isEmpty()) {
            throw new IllegalArgumentException("Selecione pelo menos um utensílio para devolução.");
        }

        CursoFicha cursoFicha = cursoFichaRepository.findById(idCursoFicha)
                .orElseThrow(() -> new IllegalArgumentException("Vínculo curso_ficha não encontrado (ID: " + idCursoFicha + ")."));

        String novoEstado = (estadoAtual != null && !estadoAtual.isBlank())
                ? estadoAtual.trim().toUpperCase()
                : "PRONTO";

        if (!ESTADOS_VALIDOS.contains(novoEstado)) {
            throw new IllegalArgumentException("Estado de devolução inválido: " + estadoAtual);
        }

        String obsLimpa = (observacao != null && !observacao.isBlank())
                ? observacao.trim()
                : "Devolvido.";

        if (obsLimpa.length() > 255) {
            obsLimpa = obsLimpa.substring(0, 255);
        }

        LocalDateTime agora = LocalDateTime.now();

        for (Long idUtensilio : utensilioIds) {
            ChecklistUtensilio anterior = checklistRepository
                    .findFirstByCursoFicha_IdAndUtensilio_IdAndSituacaoOrderByIdDesc(idCursoFicha, idUtensilio, "A")
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Nenhuma retirada encontrada para o utensílio ID: " + idUtensilio));

            String nome = anterior.getUtensilio() != null
                    ? anterior.getUtensilio().getNomeUtensilio()
                    : "Utensílio #" + idUtensilio;

            boolean emUso = anterior.getDataHoraSaida() != null && anterior.getDataHoraEntrada() == null;
            boolean pendente = !"PRONTO".equalsIgnoreCase(anterior.getEstadoAtual());

            if (!emUso && !pendente) {
                throw new IllegalArgumentException(
                        "O utensílio '" + nome + "' não está em uso nem pendente de manutenção/avaria.");
            }

            String estadoAnterior = (anterior.getEstadoAtual() != null && !anterior.getEstadoAtual().isBlank())
                    ? anterior.getEstadoAtual()
                    : "PRONTO";

            anterior.setSituacao("I");
            checklistRepository.save(anterior);

            ChecklistUtensilio novo = new ChecklistUtensilio();
            novo.setCursoFicha(cursoFicha);
            novo.setUtensilio(anterior.getUtensilio());
            novo.setEstadoAnterior(estadoAnterior);
            novo.setEstadoAtual(novoEstado);
            novo.setDataHoraSaida(anterior.getDataHoraSaida());
            novo.setDataHoraEntrada(agora);
            novo.setObservacao(obsLimpa);
            novo.setSituacao("A");

            checklistRepository.saveAndFlush(novo);

            String obsFisica = null;
            if (!"PRONTO".equals(novoEstado)) {
                String texto = "[" + novoEstado + "] " + obsLimpa;
                obsFisica = texto.length() > 255 ? texto.substring(0, 255) : texto;
            }
            utensilioRepository.atualizarObservacao(idUtensilio, obsFisica);
        }
    }
}