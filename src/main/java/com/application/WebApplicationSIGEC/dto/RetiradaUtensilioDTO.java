package com.application.WebApplicationSIGEC.dto;

import java.util.List;

public record RetiradaUtensilioDTO(
        Long idCursoFicha,
        List<Long> utensilioIds
) {}