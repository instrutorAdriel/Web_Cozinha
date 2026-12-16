package com.application.WebApplicationSIGEC.controller;

import com.application.WebApplicationSIGEC.dto.ChecklistUtensilioItemDTO;
import com.application.WebApplicationSIGEC.dto.DevolucaoUtensilioDTO;
import com.application.WebApplicationSIGEC.dto.RetiradaUtensilioDTO;
import com.application.WebApplicationSIGEC.model.Turma;
import com.application.WebApplicationSIGEC.model.Usuario;
import com.application.WebApplicationSIGEC.repository.TurmaRepository;
import com.application.WebApplicationSIGEC.service.ChecklistUtensilioService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/checklist-utensilios")
public class ChecklistUtensilioController {

    private final ChecklistUtensilioService service;
    private final TurmaRepository turmaRepository;

    public ChecklistUtensilioController(ChecklistUtensilioService service,
                                        TurmaRepository turmaRepository) {
        this.service = service;
        this.turmaRepository = turmaRepository;
    }

    @GetMapping("/ficha/{fichaId}")
    public ResponseEntity<List<ChecklistUtensilioItemDTO>> listarPorFicha(
            @PathVariable Long fichaId,
            @RequestParam(value = "idTurma", required = false) Long idTurma,
            @SessionAttribute("usuarioLogado") Usuario usuario) {

        Long turmaAtiva = idTurma;
        if (turmaAtiva == null) {
            List<Turma> turmas = turmaRepository.findTurmasByUsuarioId(usuario.getId());
            if (turmas != null && !turmas.isEmpty()) {
                turmaAtiva = turmas.get(0).getId();
            }
        }

        return ResponseEntity.ok(service.listarPorFichaETurma(fichaId, turmaAtiva));
    }

    @PostMapping("/retirada")
    public ResponseEntity<?> registrarRetirada(@RequestBody RetiradaUtensilioDTO request) {
        try {
            service.registrarRetirada(request.idCursoFicha(), request.utensilioIds());
            return ResponseEntity.ok(Map.of("mensagem", "Saída de utensílios registrada com sucesso!"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError()
                    .body(Map.of("erro", "Erro ao gravar retirada no banco: " + e.getMessage()));
        }
    }

    @PostMapping("/devolucao")
    public ResponseEntity<?> registrarDevolucao(@RequestBody DevolucaoUtensilioDTO request) {
        try {
            service.registrarDevolucao(
                    request.idCursoFicha(),
                    request.utensilioIds(),
                    request.estadoAtual(),
                    request.observacao()
            );
            return ResponseEntity.ok(Map.of("mensagem", "Devolução registrada com sucesso!"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("erro", e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError()
                    .body(Map.of("erro", "Erro ao gravar devolução no banco: " + e.getMessage()));
        }
    }
}