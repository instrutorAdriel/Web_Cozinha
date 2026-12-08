package com.application.WebApplicationSIGEC.repository;

import com.application.WebApplicationSIGEC.model.UtensilioFicha;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UtensilioFichaRepository extends JpaRepository<UtensilioFicha, Long> {

    @Query("""
        SELECT uf FROM UtensilioFicha uf
        JOIN FETCH uf.utensilio u
        WHERE uf.ficha.id = :fichaId
          AND u.situacao = 'A'
        ORDER BY u.nomeUtensilio ASC
    """)
    List<UtensilioFicha> findByFichaId(@Param("fichaId") Long fichaId);
}