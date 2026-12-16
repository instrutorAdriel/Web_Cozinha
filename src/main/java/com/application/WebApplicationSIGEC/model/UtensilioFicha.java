package com.application.WebApplicationSIGEC.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "utensilio_ficha", uniqueConstraints = {
        @UniqueConstraint(name = "uk_utensilio_ficha", columnNames = {"id_ficha", "id_utensilio"})
})
public class UtensilioFicha {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_utensilio_ficha")
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_ficha", nullable = false)
    private Ficha ficha;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_utensilio", nullable = false)
    private Utensilio utensilio;

    public UtensilioFicha() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Ficha getFicha() { return ficha; }
    public void setFicha(Ficha ficha) { this.ficha = ficha; }

    public Utensilio getUtensilio() { return utensilio; }
    public void setUtensilio(Utensilio utensilio) { this.utensilio = utensilio; }
}