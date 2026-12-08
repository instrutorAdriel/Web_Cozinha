package com.application.WebApplicationSIGEC.dto;

import java.util.List;

public record DevolucaoUtensilioDTO(
        Long idCursoFicha,
        List<Long> utensilioIds,
        String estadoAtual,
        String observacao
) {}