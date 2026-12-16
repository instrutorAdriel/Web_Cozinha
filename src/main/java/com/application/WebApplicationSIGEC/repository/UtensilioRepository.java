package com.application.WebApplicationSIGEC.repository;

import com.application.WebApplicationSIGEC.model.Utensilio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UtensilioRepository extends JpaRepository<Utensilio, Long> {

    Optional<Utensilio> findFirstByNomeUtensilioIgnoreCase(String nomeUtensilio);

    List<Utensilio> findByNomeUtensilioContainingIgnoreCase(String nomeUtensilio);

    @Modifying
    @Query("UPDATE Utensilio u SET u.observacao = :observacao WHERE u.id = :idUtensilio")
    int atualizarObservacao(@Param("idUtensilio") Long idUtensilio, @Param("observacao") String observacao);
}