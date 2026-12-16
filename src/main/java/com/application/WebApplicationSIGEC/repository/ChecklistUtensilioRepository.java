package com.application.WebApplicationSIGEC.repository;

import com.application.WebApplicationSIGEC.model.ChecklistUtensilio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ChecklistUtensilioRepository extends JpaRepository<ChecklistUtensilio, Long> {

    @Query("""
        SELECT c FROM ChecklistUtensilio c
        JOIN FETCH c.utensilio u
        WHERE c.cursoFicha.id = :cursoFichaId
          AND c.situacao = 'A'
          AND c.id = (
              SELECT MAX(c2.id)
              FROM ChecklistUtensilio c2
              WHERE c2.cursoFicha.id = c.cursoFicha.id
                AND c2.utensilio.id = c.utensilio.id
                AND c2.situacao = 'A'
          )
    """)
    List<ChecklistUtensilio> findUltimosAtivosPorCursoFicha(@Param("cursoFichaId") Long cursoFichaId);

    Optional<ChecklistUtensilio> findFirstByCursoFicha_IdAndUtensilio_IdAndSituacaoOrderByIdDesc(
            Long cursoFichaId,
            Long utensilioId,
            String situacao
    );
}