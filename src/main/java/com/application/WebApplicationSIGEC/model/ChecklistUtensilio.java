package com.application.WebApplicationSIGEC.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "checklist_utensilio")
public class ChecklistUtensilio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_checklist_utensilio")
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_curso_ficha", nullable = false)
    private CursoFicha cursoFicha;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_utensilio", nullable = false)
    private Utensilio utensilio;

    @Column(name = "data_hora_entrada")
    private LocalDateTime dataHoraEntrada;

    @Column(name = "estado_anterior", columnDefinition = "ENUM('PRONTO','EM_MANUTENCAO','DANIFICADO')")
    private String estadoAnterior = "PRONTO";

    @Column(name = "estado_atual", columnDefinition = "ENUM('PRONTO','EM_MANUTENCAO','DANIFICADO')")
    private String estadoAtual = "PRONTO";

    @Column(length = 255)
    private String observacao;

    @Column(name = "data_hora_saida")
    private LocalDateTime dataHoraSaida;

    @Column(nullable = false, length = 1)
    private String situacao = "A";

    public ChecklistUtensilio() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public CursoFicha getCursoFicha() { return cursoFicha; }
    public void setCursoFicha(CursoFicha cursoFicha) { this.cursoFicha = cursoFicha; }

    public Utensilio getUtensilio() { return utensilio; }
    public void setUtensilio(Utensilio utensilio) { this.utensilio = utensilio; }

    public LocalDateTime getDataHoraEntrada() { return dataHoraEntrada; }
    public void setDataHoraEntrada(LocalDateTime dataHoraEntrada) { this.dataHoraEntrada = dataHoraEntrada; }

    public String getEstadoAnterior() { return estadoAnterior; }
    public void setEstadoAnterior(String estadoAnterior) { this.estadoAnterior = estadoAnterior; }

    public String getEstadoAtual() { return estadoAtual; }
    public void setEstadoAtual(String estadoAtual) { this.estadoAtual = estadoAtual; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }

    public LocalDateTime getDataHoraSaida() { return dataHoraSaida; }
    public void setDataHoraSaida(LocalDateTime dataHoraSaida) { this.dataHoraSaida = dataHoraSaida; }

    public String getSituacao() { return situacao; }
    public void setSituacao(String situacao) { this.situacao = situacao; }
}