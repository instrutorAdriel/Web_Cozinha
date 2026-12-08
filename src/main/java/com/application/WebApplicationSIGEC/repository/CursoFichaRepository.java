package com.application.WebApplicationSIGEC.repository;

import com.application.WebApplicationSIGEC.model.CursoFicha;
import com.application.WebApplicationSIGEC.model.Ficha;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CursoFichaRepository extends JpaRepository<CursoFicha, Long> {

    // Busca se uma receita já está vinculada na matriz do curso
    Optional<CursoFicha> findByCurso_IdAndFicha_Id(Long idCurso, Long idFicha);

    // Retorna todas as receitas vinculadas ao curso da turma informada
    @Query("""
        SELECT DISTINCT cf.ficha FROM CursoFicha cf
        INNER JOIN Turma t ON t.curso.id = cf.curso.id
        WHERE t.id = :idTurma
          AND cf.ficha.situacao = 'A'
        ORDER BY cf.ficha.nomeFicha ASC
    """)
    List<Ficha> findFichasByTurmaCurso(@Param("idTurma") Long idTurma);

    // Retorna todas as receitas diretamente pelo ID do curso
    @Query("""
        SELECT cf.ficha FROM CursoFicha cf
        WHERE cf.curso.id = :idCurso
          AND cf.ficha.situacao = 'A'
        ORDER BY cf.ficha.nomeFicha ASC
    """)
    List<Ficha> findFichasByCursoId(@Param("idCurso") Long idCurso);

    @Query(value = """
        SELECT COUNT(m.id_movimentacao_estoque)
        FROM movimentacao_estoque m
        INNER JOIN curso_ficha cf ON cf.id_curso_ficha = m.id_curso_ficha
        INNER JOIN turma t ON t.id_curso = cf.id_curso
        WHERE t.id_turma = :idTurma
          AND cf.id_ficha = :idFicha
          AND m.tipo_movimentacao = 'SAIDA'
    """, nativeQuery = true)
    long contarSeparacoesPorTurmaEFicha(
            @Param("idTurma") Long idTurma,
            @Param("idFicha") Long idFicha
    );

    @Query(value = """
        SELECT DISTINCT cf.id_ficha
        FROM movimentacao_estoque m
        INNER JOIN curso_ficha cf ON cf.id_curso_ficha = m.id_curso_ficha
        INNER JOIN turma t ON t.id_curso = cf.id_curso
        WHERE t.id_turma = :idTurma
          AND m.tipo_movimentacao = 'SAIDA'
    """, nativeQuery = true)
    List<Long> buscarIdsFichasComInsumosSeparadosPorTurma(@Param("idTurma") Long idTurma);

    @Query(value = """
        SELECT COUNT(*)
        FROM checklist_utensilio cu
        INNER JOIN (
            SELECT id_utensilio, MAX(id_checklist_utensilio) AS max_id
            FROM checklist_utensilio
            WHERE id_ficha = :idFicha
              AND situacao = 'A'
            GROUP BY id_utensilio
        ) ult ON ult.max_id = cu.id_checklist_utensilio
        WHERE cu.data_hora_saida IS NOT NULL
          AND cu.data_hora_entrada IS NULL
    """, nativeQuery = true)
    long contarUtensiliosEmUsoPorFicha(@Param("idFicha") Long idFicha);

    @Query(value = """
        SELECT COUNT(*)
        FROM checklist_utensilio cu
        INNER JOIN (
            SELECT cu2.id_curso_ficha, cu2.id_utensilio, MAX(cu2.id_checklist_utensilio) AS max_id
            FROM checklist_utensilio cu2
            INNER JOIN curso_ficha cf ON cf.id_curso_ficha = cu2.id_curso_ficha
            INNER JOIN turma t ON t.id_curso = cf.id_curso
            WHERE t.id_turma = :idTurma
              AND cf.id_ficha = :idFicha
              AND cu2.situacao = 'A'
            GROUP BY cu2.id_curso_ficha, cu2.id_utensilio
        ) ult ON ult.max_id = cu.id_checklist_utensilio
        WHERE cu.data_hora_saida IS NOT NULL
          AND cu.data_hora_entrada IS NULL
    """, nativeQuery = true)
    long contarUtensiliosEmUsoPorTurmaEFicha(
            @Param("idTurma") Long idTurma,
            @Param("idFicha") Long idFicha
    );
}