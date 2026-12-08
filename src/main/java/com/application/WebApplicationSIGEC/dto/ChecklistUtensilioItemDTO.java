package com.application.WebApplicationSIGEC.dto;

import com.application.WebApplicationSIGEC.model.ChecklistUtensilio;
import com.application.WebApplicationSIGEC.model.Utensilio;
import com.application.WebApplicationSIGEC.model.UtensilioFicha;

import java.time.LocalDateTime;

public record ChecklistUtensilioItemDTO(
        Long idUtensilioFicha,
        Long idCursoFicha,
        Long idChecklistUtensilio,
        Long idUtensilio,
        String nomeUtensilio,
        Integer quantidade,
        String estadoAnterior,
        String estadoAtual,
        String observacao,
        LocalDateTime dataHoraSaida,
        LocalDateTime dataHoraEntrada,
        boolean emUso
) {
    public static ChecklistUtensilioItemDTO from(UtensilioFicha uf, Long idCursoFicha, ChecklistUtensilio ultimo) {
        Utensilio u = uf.getUtensilio();
        int qtd = (u != null && u.getQuantidade() != null) ? u.getQuantidade() : 0;

        if (ultimo == null) {
            return new ChecklistUtensilioItemDTO(
                    uf.getId(),
                    idCursoFicha,
                    null,
                    u != null ? u.getId() : null,
                    u != null ? u.getNomeUtensilio() : "Utensílio não identificado",
                    qtd,
                    "PRONTO",
                    "PRONTO",
                    null,
                    null,
                    null,
                    false
            );
        }

        boolean emUso = ultimo.getDataHoraSaida() != null && ultimo.getDataHoraEntrada() == null;
        return new ChecklistUtensilioItemDTO(
                uf.getId(),
                idCursoFicha,
                ultimo.getId(),
                u != null ? u.getId() : null,
                u != null ? u.getNomeUtensilio() : "Utensílio não identificado",
                qtd,
                ultimo.getEstadoAnterior() != null ? ultimo.getEstadoAnterior() : "PRONTO",
                ultimo.getEstadoAtual() != null ? ultimo.getEstadoAtual() : "PRONTO",
                ultimo.getObservacao(),
                ultimo.getDataHoraSaida(),
                ultimo.getDataHoraEntrada(),
                emUso
        );
    }
}