package com.application.WebApplicationSIGEC.controller;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import com.application.WebApplicationSIGEC.model.Agendamento;
import com.application.WebApplicationSIGEC.model.Ficha;
import com.application.WebApplicationSIGEC.model.Turma;
import com.application.WebApplicationSIGEC.repository.TurmaRepository;
import com.application.WebApplicationSIGEC.service.HomeService;
import com.application.WebApplicationSIGEC.service.FichasService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import com.application.WebApplicationSIGEC.model.Usuario;
import com.application.WebApplicationSIGEC.service.SessaoService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

@Controller
@RequestMapping("/")
public class HomeController {

    @Autowired
    private SessaoService sessaoService;

    @Autowired
    private HomeService homeService;

    @Autowired
    private FichasService fichasService;

    @Autowired
    private TurmaRepository turmaRepository;

    @GetMapping("/home")
    public String exibirHome(Model model, HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        String primeiroNome = "Instrutor";
        if (usuarioLogado != null && usuarioLogado.getNomeUsuario() != null && !usuarioLogado.getNomeUsuario().trim().isEmpty()) {
            String nomeLimpo = usuarioLogado.getNomeUsuario().trim();
            String parteInicial = nomeLimpo.split("\\s+")[0];
            if (!parteInicial.isEmpty()) {
                primeiroNome = parteInicial.substring(0, 1).toUpperCase() + parteInicial.substring(1).toLowerCase();
            }
        }
        model.addAttribute("nomeUsuario", primeiroNome);

        try {
            LocalDate hoje = LocalDate.now();
            DateTimeFormatter formatador = DateTimeFormatter.ofPattern("EEEE, dd 'de' MMMM", new Locale("pt", "BR"));
            String dataAtualFormatada = hoje.format(formatador);
            dataAtualFormatada = dataAtualFormatada.substring(0, 1).toUpperCase() + dataAtualFormatada.substring(1);
            model.addAttribute("dataDeHoje", dataAtualFormatada);
        } catch (Exception e) {
            model.addAttribute("dataDeHoje", "");
        }

        java.time.LocalTime agora = java.time.LocalTime.now();
        String saudacao = "Bom dia";
        if (agora.getHour() >= 12 && agora.getHour() < 18) {
            saudacao = "Boa tarde";
        } else if (agora.getHour() >= 18 || agora.getHour() < 5) {
            saudacao = "Boa noite";
        }
        model.addAttribute("saudacao", saudacao);

        return "home";
    }

    @GetMapping("/logout")
    public String logout(HttpSession session) {
        sessaoService.encerrarSessao(session);
        return "redirect:/";
    }

    @GetMapping("/api/agendamentos/hoje")
    @ResponseBody
    public ResponseEntity<List<Agendamento>> getAgendamentosDoDia(
            @RequestParam(value = "idTurma", required = false) Long idTurma,
            HttpSession session) {

        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        Long turmaAtiva = resolverTurmaSelecionada(usuarioLogado.getId(), idTurma);
        if (turmaAtiva == null) {
            return ResponseEntity.noContent().build();
        }

        LocalDate dataBusca = LocalDate.now();
        List<Agendamento> agendamentos = homeService.buscarAulasDoDia(dataBusca, usuarioLogado.getId(), turmaAtiva);

        if (agendamentos.isEmpty()) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(agendamentos);
    }

    @GetMapping("/api/agendamentos/semana")
    @ResponseBody
    public ResponseEntity<List<Agendamento>> getAgendamentosDaSemana(
            @RequestParam("inicio") LocalDate inicio,
            @RequestParam("fim") LocalDate fim,
            @RequestParam(value = "idTurma", required = false) Long idTurma,
            HttpSession session
    ) {
        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        Long turmaAtiva = resolverTurmaSelecionada(usuarioLogado.getId(), idTurma);
        if (turmaAtiva == null) {
            return ResponseEntity.noContent().build();
        }

        if (inicio.isAfter(fim)) {
            return ResponseEntity.badRequest().build();
        }

        List<Agendamento> agendamentos = homeService.buscarAulasDaSemana(inicio, fim, usuarioLogado.getId(), turmaAtiva);
        return ResponseEntity.ok(agendamentos);
    }

    @GetMapping("/api/fichas/{fichaId}/detalhes")
    @ResponseBody
    public ResponseEntity<?> getDetalhesFicha(@PathVariable Long fichaId,
                                              @RequestParam(value = "idTurma", required = false) Long idTurma, HttpSession httpSession) {
        Usuario user = (Usuario) httpSession.getAttribute("usuarioLogado");
        Long turmaAtiva = (user != null)
                ? resolverTurmaSelecionada(user.getId(), idTurma)
                : idTurma;
        Map<String, Object> detalhes = homeService.buscarDetalhesDaReceita(fichaId, turmaAtiva);
        return ResponseEntity.ok(detalhes);
    }

    @GetMapping("/api/fichas")
    @ResponseBody
    public ResponseEntity<?> getTodasFichas(
            @RequestParam(value = "idTurma", required = false) Long idTurma,
            HttpSession session) {

        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        Long turmaAtiva = resolverTurmaSelecionada(usuarioLogado.getId(), idTurma);
        if (turmaAtiva == null) {
            return ResponseEntity.noContent().build();
        }

        List<?> acervoCruzado = fichasService.buscarAcervoReceitasDaTurma(turmaAtiva);
        return ResponseEntity.ok(acervoCruzado);
    }

    @GetMapping("/api/turmas")
    @ResponseBody
    public ResponseEntity<List<com.application.WebApplicationSIGEC.model.Turma>> getTurmasDoUsuario(HttpSession session) {
        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        List<com.application.WebApplicationSIGEC.model.Turma> turmasDoUsuario = turmaRepository.findTurmasByUsuarioId(usuarioLogado.getId());
        return ResponseEntity.ok(turmasDoUsuario);
    }

    @PostMapping("/api/fichas/confirmar-separacao")
    @ResponseBody
    public ResponseEntity<String> confirmarSeparacaoInsumos(@RequestBody Map<String, Object> payload, HttpSession httpSession) {
        Usuario usuarioLogado = (Usuario) httpSession.getAttribute("usuarioLogado");
        if (usuarioLogado == null) {
            return ResponseEntity.status(401).body("Usuário não autenticado.");
        }

        @SuppressWarnings("unchecked")
        List<Number> insumosNum = (List<Number>) payload.get("insumosMarcados");
        if (insumosNum == null || insumosNum.isEmpty()) {
            return ResponseEntity.badRequest().body("Nenhum insumo selecionado.");
        }

        List<Long> insumoIds = insumosNum.stream().map(Number::longValue).toList();
        Long idTurmaParam = payload.get("idTurma") != null
                ? Long.valueOf(payload.get("idTurma").toString())
                : null;
        Long turmaAtiva = resolverTurmaSelecionada(usuarioLogado.getId(), idTurmaParam);
        String observacao = (String) payload.get("observacao");

        try {
            homeService.confirmarSeparacaoInsumos(insumoIds, turmaAtiva, observacao);
            return ResponseEntity.ok("Estoque atualizado com sucesso!");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/api/fichas/confirmar-utensilios")
    @ResponseBody
    public ResponseEntity<String> confirmarSaidaUtensilios(@RequestBody Map<String, Object> payload, HttpSession session) {
        @SuppressWarnings("unchecked")
        List<Number> idsNum = (List<Number>) payload.get("checklistIds");
        if (idsNum == null || idsNum.isEmpty()) {
            return ResponseEntity.badRequest().body("Nenhum utensílio selecionado.");
        }
        List<Long> checklistIds = idsNum.stream().map(Number::longValue).toList();

        try {
            homeService.confirmarSaidaUtensilios(checklistIds);
            return ResponseEntity.ok("Saída de utensílios registrada com sucesso!");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/api/fichas/devolver-utensilio")
    @ResponseBody
    public ResponseEntity<String> registrarDevolucaoUtensilio(@RequestBody Map<String, Object> payload, HttpSession session) {
        @SuppressWarnings("unchecked")
        List<Number> idsNum = (List<Number>) payload.get("checklistIds");
        if (idsNum == null || idsNum.isEmpty()) {
            return ResponseEntity.badRequest().body("Nenhum utensílio selecionado para devolução.");
        }

        List<Long> checklistIds = idsNum.stream().map(Number::longValue).toList();
        String estadoAtual = (String) payload.get("estadoAtual");
        String observacao = (String) payload.get("observacao");

        try {
            homeService.registrarDevolucaoUtensilio(checklistIds, estadoAtual, observacao);
            return ResponseEntity.ok("Devolução registrada com sucesso!");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // ==========================================
    // ENDPOINTS DE SOLICITAÇÃO EXTRA
    // ==========================================
    @PostMapping("/api/fichas/solicitar-insumo-extra")
    @ResponseBody
    public ResponseEntity<String> solicitarInsumoExtra(@RequestBody Map<String, Object> payload, HttpSession session) {
        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        try {
            String nomeInsumo = (String) payload.get("nomeInsumo");
            Double quantidade = Double.valueOf(payload.get("quantidade").toString());
            String unidadeMedida = (String) payload.get("unidadeMedida");
            String justificativa = (String) payload.get("justificativa");
            Long idTurma = Long.valueOf(payload.get("idTurma").toString());

            homeService.salvarSolicitacaoInsumoExtra(usuarioLogado.getId(), idTurma, nomeInsumo, quantidade, unidadeMedida, justificativa);
            return ResponseEntity.ok("Solicitação de insumo extra registrada com sucesso!");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Erro ao salvar solicitação: " + e.getMessage());
        }
    }

    @PostMapping("/api/fichas/solicitar-utensilio-extra")
    @ResponseBody
    public ResponseEntity<String> solicitarUtensilioExtra(@RequestBody Map<String, Object> payload, HttpSession session) {
        Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");

        try {
            String nomeUtensilio = (String) payload.get("nomeUtensilio");
            Integer quantidade = Integer.valueOf(payload.get("quantidade").toString());
            String justificativa = (String) payload.get("justificativa");
            Long idTurma = Long.valueOf(payload.get("idTurma").toString());

            homeService.salvarSolicitacaoUtensilioExtra(usuarioLogado.getId(), idTurma, nomeUtensilio, quantidade, justificativa);
            return ResponseEntity.ok("Solicitação de utensílio extra registrada com sucesso!");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Erro ao salvar solicitação: " + e.getMessage());
        }
    }

    public TurmaRepository getTurmaRepository() {
        return turmaRepository;
    }

    public void setTurmaRepository(TurmaRepository turmaRepository) {
        this.turmaRepository = turmaRepository;
    }

    private Long resolverTurmaSelecionada(Long idUsuario, Long idTurmaParam) {
        if (idTurmaParam != null) {
            return idTurmaParam;
        }
        List<Turma> turmas = turmaRepository.findTurmasByUsuarioId(idUsuario);
        return (turmas != null && !turmas.isEmpty()) ? turmas.get(0).getId() : null;
    }
}