const CalendarioSIGEC = {
    state: {
        dataAtual: new Date(),
        diaSelecionado: new Date().getDate(),
        dataIsoSelecionada: null,
        alocacoesPorData: {},
        cacheAgendamentos: [],
        cacheDisponiveis: [],
        fichasAlocando: new Set(),
        agendamentosDesalocando: new Set(),
        abortControllerDia: null,
        termoBusca: ""
    },

    elements: {
        selectTurma: document.getElementById("turma-select") || document.getElementById("select-turma"),
        grid: document.getElementById("cal-grid"),
        indicadorMes: document.getElementById("cal-month"),
        labelDataPainel: document.getElementById("cal-panel-date"),
        containerAlocadas: document.getElementById("cal-allocated"),
        containerDisponiveis: document.getElementById("cal-available"),
        btnPrev: document.getElementById("cal-prev"),
        btnNext: document.getElementById("cal-next"),
        inputBusca: document.getElementById("cal-recipe-search"),
        btnLimparBusca: document.getElementById("cal-search-clear"),
        dropdownBusca: document.getElementById("cal-search-dropdown")
    },

    nomesMeses: [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ],

    init() {
        const ano = this.state.dataAtual.getFullYear();
        const mes = this.state.dataAtual.getMonth();
        const diaValido = this.obterPrimeiroDiaValido(ano, mes, this.state.diaSelecionado);
        if (diaValido) {
            this.state.diaSelecionado = diaValido;
        }
        this.bindEvents();
        this.carregarTurmas();
    },

    getTurmaId() {
        if (this.elements.selectTurma && this.elements.selectTurma.value) {
            return this.elements.selectTurma.value;
        }
        return sessionStorage.getItem("turmaSelecionadaId") || "1";
    },

    bindEvents() {
        const { selectTurma, btnPrev, btnNext, inputBusca, btnLimparBusca, dropdownBusca } = this.elements;

        if (selectTurma) {
            selectTurma.addEventListener("change", () => {
                if (selectTurma.value) {
                    sessionStorage.setItem("turmaSelecionadaId", selectTurma.value);
                }
                this.state.fichasAlocando.clear();
                this.state.agendamentosDesalocando.clear();
                this.limparPesquisa(false);
                this.sincronizarTudoDaTurma(true);
            });
        }

        if (btnPrev) {
            btnPrev.addEventListener("click", () => this.mudarMes(-1));
        }

        if (btnNext) {
            btnNext.addEventListener("click", () => this.mudarMes(1));
        }

        // Eventos do Filtro de Pesquisa (Estilo App Android)
        if (inputBusca) {
            inputBusca.addEventListener("input", (e) => {
                this.aplicarFiltroPesquisa(e.target.value, true);
            });

            inputBusca.addEventListener("focus", () => {
                if (this.state.termoBusca.trim().length > 0) {
                    this.renderizarDropdownBusca();
                }
            });

            inputBusca.addEventListener("keydown", (e) => {
                if (e.key === "Escape") {
                    if (dropdownBusca && !dropdownBusca.hidden) {
                        dropdownBusca.hidden = true;
                    } else {
                        this.limparPesquisa(true);
                    }
                } else if (e.key === "Enter") {
                    e.preventDefault();
                    const primeiraOpcao = dropdownBusca ? dropdownBusca.querySelector(".cal-search-option") : null;
                    if (primeiraOpcao) {
                        primeiraOpcao.click();
                    }
                }
            });
        }

        if (btnLimparBusca) {
            btnLimparBusca.addEventListener("click", () => {
                this.limparPesquisa(true);
                if (inputBusca) inputBusca.focus();
            });
        }

        // Fecha o dropdown ao clicar fora da caixa de busca
        document.addEventListener("click", (e) => {
            if (!dropdownBusca || dropdownBusca.hidden) return;
            const dentroDaBusca = e.target.closest(".cal-search-wrapper");
            if (!dentroDaBusca) {
                dropdownBusca.hidden = true;
            }
        });
    },

    // =========================================================
    // FILTRO E AUTOCOMPLETE DE RECEITAS NO CALENDÁRIO
    // =========================================================
    normalizarTextoBusca(texto) {
        return (texto || "")
            .toString()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    },

    formatarDataCurta(dataIso) {
        if (!dataIso || !dataIso.includes("-")) return "";
        const [, mes, dia] = dataIso.split("-");
        return `${dia}/${mes}`;
    },

    obterAgendamentosFiltrados() {
        const termo = this.normalizarTextoBusca(this.state.termoBusca);
        if (!termo) return [];

        return this.state.cacheAgendamentos
            .filter(ag => this.normalizarTextoBusca(ag.nome).includes(termo))
            .sort((a, b) => (a.dataIso || "").localeCompare(b.dataIso || ""));
    },

    aplicarFiltroPesquisa(valorBruto, exibirDropdown = true) {
        const { btnLimparBusca, dropdownBusca } = this.elements;
        this.state.termoBusca = valorBruto || "";
        const temTexto = this.state.termoBusca.trim().length > 0;

        if (btnLimparBusca) {
            btnLimparBusca.hidden = !temTexto;
        }

        this.atualizarBolinhasNoGrid();

        if (temTexto && exibirDropdown) {
            this.renderizarDropdownBusca();
        } else if (dropdownBusca) {
            dropdownBusca.hidden = true;
        }
    },

    limparPesquisa(atualizarGrid = true) {
        const { inputBusca, btnLimparBusca, dropdownBusca } = this.elements;
        this.state.termoBusca = "";
        if (inputBusca) inputBusca.value = "";
        if (btnLimparBusca) btnLimparBusca.hidden = true;
        if (dropdownBusca) {
            dropdownBusca.hidden = true;
            dropdownBusca.innerHTML = "";
        }
        if (atualizarGrid) {
            this.atualizarBolinhasNoGrid();
        }
    },

    renderizarDropdownBusca() {
        const { dropdownBusca } = this.elements;
        if (!dropdownBusca) return;

        const resultados = this.obterAgendamentosFiltrados();
        dropdownBusca.innerHTML = "";

        if (resultados.length === 0) {
            dropdownBusca.innerHTML = '<li class="cal-search-empty">Nenhuma receita encontrada nesta turma.</li>';
            dropdownBusca.hidden = false;
            return;
        }

        resultados.forEach(ag => {
            const li = document.createElement("li");
            li.className = "cal-search-option";
            li.textContent = ag.nome;
            li.title = ag.nome;

            li.addEventListener("click", () => {
                this.selecionarResultadoBusca(ag);
            });

            dropdownBusca.appendChild(li);
        });

        dropdownBusca.hidden = false;
    },

    selecionarResultadoBusca(agendamento) {
        const { inputBusca, dropdownBusca, btnLimparBusca } = this.elements;
        if (!agendamento || !agendamento.dataIso) return;

        // Preenche o campo com o nome exato da receita e fecha o dropdown
        this.state.termoBusca = agendamento.nome;
        if (inputBusca) inputBusca.value = agendamento.nome;
        if (btnLimparBusca) btnLimparBusca.hidden = false;
        if (dropdownBusca) dropdownBusca.hidden = true;

        const [anoStr, mesStr, diaStr] = agendamento.dataIso.split("-");
        const anoDestino = parseInt(anoStr, 10);
        const mesDestino = parseInt(mesStr, 10) - 1;
        const diaDestino = parseInt(diaStr, 10);

        const mudouMesOuAno =
            this.state.dataAtual.getFullYear() !== anoDestino ||
            this.state.dataAtual.getMonth() !== mesDestino;

        this.state.diaSelecionado = diaDestino;

        if (mudouMesOuAno) {
            this.state.dataAtual.setDate(1);
            this.state.dataAtual.setFullYear(anoDestino);
            this.state.dataAtual.setMonth(mesDestino);
            this.renderizarGrid();
        } else {
            const { grid } = this.elements;
            if (grid) {
                grid.querySelectorAll(".day-cell").forEach(c => c.classList.remove("active-selected"));
                const celulaAlvo = grid.querySelector(`.day-cell[data-date="${agendamento.dataIso}"]`);
                if (celulaAlvo) celulaAlvo.classList.add("active-selected");
            }
            this.atualizarBolinhasNoGrid();
        }

        this.selecionarDiaInstantaneo(diaDestino);
    },

    // =========================================================
    // VALIDAÇÃO DE DATAS, FERIADOS E NAVEGAÇÃO ENTRE MESES
    // =========================================================
    obterDataPascoa(ano) {
        const a = ano % 19;
        const b = Math.floor(ano / 100);
        const c = ano % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);

        const mes = Math.floor((h + l - 7 * m + 114) / 31);
        const dia = ((h + l - 7 * m + 114) % 31) + 1;

        return new Date(ano, mes - 1, dia);
    },

    obterFeriados(ano) {
        const feriados = [
            `${ano}-01-01`, `${ano}-04-21`, `${ano}-05-01`, `${ano}-09-07`,
            `${ano}-10-12`, `${ano}-11-02`, `${ano}-11-15`, `${ano}-11-20`,
            `${ano}-11-30`, `${ano}-12-25`
        ];

        const pascoa = this.obterDataPascoa(ano);
        const sextaSanta = new Date(ano, pascoa.getMonth(), pascoa.getDate() - 2);
        const corpusChristi = new Date(ano, pascoa.getMonth(), pascoa.getDate() + 60);
        const sextaIso = `${sextaSanta.getFullYear()}-${String(sextaSanta.getMonth() + 1).padStart(2, "0")}-${String(sextaSanta.getDate()).padStart(2, "0")}`;
        const corpusChristiIso = `${corpusChristi.getFullYear()}-${String(corpusChristi.getMonth() + 1).padStart(2, "0")}-${String(corpusChristi.getDate()).padStart(2, "0")}`;

        feriados.push(sextaIso);
        feriados.push(corpusChristiIso);

        return feriados;
    },

    verificarDataPermitida(dataIso) {
        if (!dataIso || !/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) {
            return { permitida: false, motivo: "Data inválida." };
        }

        const [ano, mes, dia] = dataIso.split("-").map(Number);
        const data = new Date(ano, mes - 1, dia);

        if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) {
            return { permitida: false, motivo: "Data inválida." };
        }

        if (this.obterFeriados(ano).includes(dataIso)) {
            return { permitida: false, motivo: "Não é permitido agendar fichas em feriados." };
        }

        const diaSemana = data.getDay();
        if (diaSemana === 0 || diaSemana === 6) {
            return { permitida: false, motivo: "Não é permitido agendar fichas aos finais de semana." };
        }

        return { permitida: true, motivo: "" };
    },

    obterPrimeiroDiaValido(ano, mes, diaPreferido = 1) {
        const totalDias = new Date(ano, mes + 1, 0).getDate();

        for (let dia = Math.min(diaPreferido, totalDias); dia <= totalDias; dia++) {
            const dataIso = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
            if (this.verificarDataPermitida(dataIso).permitida) {
                return dia;
            }
        }

        for (let dia = 1; dia < Math.min(diaPreferido, totalDias + 1); dia++) {
            const dataIso = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
            if (this.verificarDataPermitida(dataIso).permitida) {
                return dia;
            }
        }

        return null;
    },

    mudarMes(direcao) {
        const data = this.state.dataAtual;
        const diaAnterior = this.state.diaSelecionado || 1;

        data.setDate(1);
        data.setMonth(data.getMonth() + direcao);

        const ano = data.getFullYear();
        const mes = data.getMonth();

        const diaValido = this.obterPrimeiroDiaValido(ano, mes, diaAnterior);
        if (diaValido) {
            this.state.diaSelecionado = diaValido;
        }

        this.renderizarGrid();
        if (diaValido) {
            this.selecionarDiaInstantaneo(diaValido);
        }
    },

    // =========================================================
    // NORMALIZAÇÃO SEGURA DE DADOS E DATAS
    // =========================================================
    normalizarDataIso(dataBruta) {
        if (!dataBruta) return null;
        if (Array.isArray(dataBruta)) {
            return `${dataBruta[0]}-${String(dataBruta[1]).padStart(2, "0")}-${String(dataBruta[2]).padStart(2, "0")}`;
        }
        if (typeof dataBruta === "string") {
            return dataBruta.split("T")[0].trim();
        }
        return null;
    },

    extrairAgendamento(ag) {
        const fichaObj = ag.ficha || (ag.turmaFicha ? ag.turmaFicha.ficha : ag);
        const idAgendamento = ag.idAgendamento || ag.id;
        const idFicha = fichaObj ? (fichaObj.idFicha || fichaObj.id) : idAgendamento;
        const nome = fichaObj ? (fichaObj.nomeFicha || fichaObj.nome || fichaObj.titulo) : "Ficha sem título";
        const dataIso = this.normalizarDataIso(ag.data || (ag.turmaFicha ? ag.turmaFicha.data : null));

        return { idAgendamento, idFicha, nome, dataIso };
    },

    extrairFichaDisponivel(item) {
        const fichaObj = item.ficha ? item.ficha : item;
        const idFicha = item.idFicha || item.id_ficha || item.id || (fichaObj ? fichaObj.id : null);
        const nome = fichaObj ? (fichaObj.nomeFicha || fichaObj.nome || item.nomeFicha) : "Ficha sem título";
        return { idFicha, nome };
    },

    // =========================================================
    // CARREGAMENTO DAS TURMAS E CACHE DA TURMA ATIVA
    // =========================================================
    async carregarTurmas() {
        if (!this.elements.selectTurma) {
            this.sincronizarTudoDaTurma(true);
            return;
        }

        try {
            const response = await fetch("/turmas/usuario");
            if (!response.ok) throw new Error("Erro ao carregar turmas");

            const turmas = await response.json();
            const select = this.elements.selectTurma;
            select.innerHTML = "";

            if (turmas.length === 0) {
                select.innerHTML = '<option value="1">Turma 1</option>';
            } else {
                turmas.forEach(turma => {
                    const id = turma.idTurma || turma.id;
                    const nomeTurma = turma.nomeTurma || turma.nome || "Turma sem nome";
                    let labNome = "";
                    if (typeof turma.laboratorio === "object" && turma.laboratorio !== null) {
                        labNome = turma.laboratorio.nomeLaboratorio || "";
                    } else if (typeof turma.laboratorio === "string") {
                        labNome = turma.laboratorio;
                    }
                    const textoOpcao = labNome ? `${nomeTurma} (${labNome})` : nomeTurma;
                    select.appendChild(new Option(textoOpcao, id));
                });

                const turmaSalva = sessionStorage.getItem("turmaSelecionadaId");
                const existeTurma = turmas.some(t => String(t.idTurma || t.id) === String(turmaSalva));
                if (turmaSalva && existeTurma) {
                    select.value = turmaSalva;
                }
            }
        } catch (erro) {
            console.error("Erro no carregamento das turmas:", erro);
            if (this.elements.selectTurma) {
                this.elements.selectTurma.innerHTML = '<option value="1">Turma 1</option>';
            }
        } finally {
            this.sincronizarTudoDaTurma(true);
        }
    },

    async sincronizarTudoDaTurma(exibirLoadingInicial = false) {
        const idTurma = this.getTurmaId();
        const { dataAtual, diaSelecionado } = this.state;
        const ano = dataAtual.getFullYear();
        const mes = dataAtual.getMonth();
        const dataIso = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(diaSelecionado).padStart(2, "0")}`;
        this.state.dataIsoSelecionada = dataIso;

        if (exibirLoadingInicial) {
            this.renderizarGrid();
            const htmlSpinner = '<div class="spinner-container"><div class="spinner-loader"></div></div>';
            if (this.elements.containerAlocadas) this.elements.containerAlocadas.innerHTML = htmlSpinner;
            if (this.elements.containerDisponiveis) this.elements.containerDisponiveis.innerHTML = htmlSpinner;
        }

        try {
            const [resAlocadasMes, resDia] = await Promise.all([
                fetch(`/calendario/fichas-alocadas?idTurma=${idTurma}`),
                fetch(`/calendario/fichas?data=${dataIso}&idTurma=${idTurma}`)
            ]);

            if (resAlocadasMes.ok) {
                const agendamentosBrutos = await resAlocadasMes.json();
                this.state.cacheAgendamentos = agendamentosBrutos
                    .map(ag => this.extrairAgendamento(ag))
                    .filter(ag => ag.dataIso !== null);
                this.recalcularMapaDeBolinhas();
            }

            if (resDia.ok) {
                const dadosDia = await resDia.json();
                const disponiveisBrutas = dadosDia.disponiveis || dadosDia.Disponiveis || [];
                const idsAlocadosNaTurma = new Set(this.state.cacheAgendamentos.map(a => String(a.idFicha)));

                this.state.cacheDisponiveis = disponiveisBrutas
                    .map(item => this.extrairFichaDisponivel(item))
                    .filter(f => f.idFicha != null && !idsAlocadosNaTurma.has(String(f.idFicha)));
            }

            this.atualizarBolinhasNoGrid();
            this.renderizarPainelDoCache(this.state.dataIsoSelecionada);
        } catch (erro) {
            console.error("Erro ao sincronizar dados da turma:", erro);
        }
    },

    recalcularMapaDeBolinhas() {
        this.state.alocacoesPorData = {};
        this.state.cacheAgendamentos.forEach(ag => {
            if (ag.dataIso) {
                this.state.alocacoesPorData[ag.dataIso] = (this.state.alocacoesPorData[ag.dataIso] || 0) + 1;
            }
        });
    },

    // =========================================================
    // TROCA DE DIA INSTANTÂNEA PRESERVANDO FICHAS EM LOADING
    // =========================================================
    selecionarDiaInstantaneo(dia) {
        const { dataAtual } = this.state;
        const ano = dataAtual.getFullYear();
        const mes = dataAtual.getMonth();
        const dataIso = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

        this.state.diaSelecionado = dia;
        this.state.dataIsoSelecionada = dataIso;

        this.renderizarPainelDoCache(dataIso);
        this.sincronizarDiaEmBackground(dataIso);
    },

    renderizarPainelDoCache(dataIso) {
        const { labelDataPainel, containerAlocadas, containerDisponiveis } = this.elements;
        if (!dataIso || !containerAlocadas || !containerDisponiveis) return;

        const [anoStr, mesStr, diaStr] = dataIso.split("-");
        const diaNum = parseInt(diaStr, 10);
        const mesIndex = parseInt(mesStr, 10) - 1;

        if (labelDataPainel) {
            labelDataPainel.textContent = `${diaNum} De ${this.nomesMeses[mesIndex]}, ${anoStr}`;
        }

        const alocadasHoje = this.state.cacheAgendamentos.filter(ag => ag.dataIso === dataIso);
        const idsAlocadosNaTurma = new Set(this.state.cacheAgendamentos.map(a => String(a.idFicha)));
        const disponiveis = this.state.cacheDisponiveis.filter(f => !idsAlocadosNaTurma.has(String(f.idFicha)));

        containerAlocadas.innerHTML = "";
        containerDisponiveis.innerHTML = "";

        if (alocadasHoje.length === 0) {
            containerAlocadas.innerHTML = '<p class="crumb-muted msg-vazia">Nenhuma aula programada para este dia.</p>';
        } else {
            alocadasHoje.forEach(ag => {
                containerAlocadas.appendChild(this.criarCardFicha({
                    id: ag.idAgendamento,
                    idFicha: ag.idFicha,
                    nome: ag.nome
                }, "delete"));
            });
        }

        if (disponiveis.length === 0) {
            containerDisponiveis.innerHTML = '<p class="crumb-muted msg-vazia">Acervo vazio ou todas já agendadas.</p>';
        } else {
            disponiveis.forEach(ficha => {
                containerDisponiveis.appendChild(this.criarCardFicha({
                    id: ficha.idFicha,
                    idFicha: ficha.idFicha,
                    nome: ficha.nome
                }, "append"));
            });
        }
    },

    async sincronizarDiaEmBackground(dataIso) {
        if (this.state.fichasAlocando.size > 0 || this.state.agendamentosDesalocando.size > 0) return;

        if (this.state.abortControllerDia) {
            this.state.abortControllerDia.abort();
        }
        this.state.abortControllerDia = new AbortController();

        const idTurma = this.getTurmaId();
        try {
            const response = await fetch(`/calendario/fichas?data=${dataIso}&idTurma=${idTurma}`, {
                signal: this.state.abortControllerDia.signal
            });
            if (!response.ok) return;

            const dados = await response.json();
            if (this.state.fichasAlocando.size > 0 || this.state.agendamentosDesalocando.size > 0) return;

            const alocadasValidasDoDia = (dados.alocadas || [])
                .map(ag => this.extrairAgendamento(ag))
                .filter(ag => !ag.dataIso || ag.dataIso === dataIso)
                .map(ag => ({ ...ag, dataIso: ag.dataIso || dataIso }));

            const disponiveisServidor = (dados.disponiveis || dados.Disponiveis || [])
                .map(item => this.extrairFichaDisponivel(item));

            this.state.cacheAgendamentos = [
                ...this.state.cacheAgendamentos.filter(ag => ag.dataIso !== dataIso),
                ...alocadasValidasDoDia
            ];

            const idsAlocadosNaTurma = new Set(this.state.cacheAgendamentos.map(a => String(a.idFicha)));
            this.state.cacheDisponiveis = disponiveisServidor.filter(
                f => f.idFicha != null && !idsAlocadosNaTurma.has(String(f.idFicha))
            );

            this.recalcularMapaDeBolinhas();
            this.atualizarBolinhasNoGrid();

            if (this.state.dataIsoSelecionada === dataIso &&
                this.state.fichasAlocando.size === 0 &&
                this.state.agendamentosDesalocando.size === 0) {
                this.renderizarPainelDoCache(dataIso);
            }
        } catch (e) {
            // Ignora AbortError
        }
    },

    // =========================================================
    // MODAL DE AVISO SIGEC ADAPTADO POR SITUAÇÃO
    // =========================================================
    interpretarSituacaoBloqueio(textoResposta, acao, nomeFicha) {
        const bruto = (textoResposta || "").trim();
        const ehRespostaTecnica = bruto === "" || bruto.startsWith("{") || bruto.startsWith("<");
        const msg = ehRespostaTecnica ? "" : bruto.toLowerCase();

        const acaoTexto = acao === "alocar" ? "alocar" : "desalocar";
        const tituloBase = nomeFicha
            ? `Não é possível ${acaoTexto} "${nomeFicha}"`
            : (acao === "alocar" ? "Agendamento bloqueado" : "Desalocação bloqueada");

        const temInsumo = msg.includes("insumo") || msg.includes("separad");
        const temUtensilio = msg.includes("utens") || msg.includes("em uso");

        if (temInsumo && temUtensilio) {
            return {
                icone: "lock",
                titulo: tituloBase,
                motivo: acao === "alocar"
                    ? "Esta ficha já possui insumos separados no estoque e utensílios retirados em uso, não podendo ser agendada."
                    : "Os insumos desta aula já foram separados no estoque e há utensílios retirados em uso. Devolva os utensílios na tela inicial; como houve baixa de estoque, o agendamento permanece fixo nesta data."
            };
        }

        if (temUtensilio) {
            return {
                icone: "lock",
                titulo: tituloBase,
                motivo: acao === "alocar"
                    ? "Há utensílios retirados em uso para esta receita. Registre a devolução deles na tela inicial antes de agendar."
                    : "Há utensílios retirados em uso para esta aula. Registre a devolução deles na tela inicial antes de remover este agendamento."
            };
        }

        if (temInsumo) {
            return {
                icone: "lock",
                titulo: tituloBase,
                motivo: acao === "alocar"
                    ? "Esta ficha já possui insumos separados no estoque para esta turma e não pode ser alocada."
                    : "Como os insumos desta aula já foram separados no estoque, o agendamento permanece fixo nesta data."
            };
        }

        if (msg.includes("já está agendada")) {
            return {
                icone: "event_repeat",
                titulo: tituloBase,
                motivo: "Esta receita já possui um agendamento ativo para esta turma no calendário."
            };
        }

        if (msg.includes("feriado") || msg.includes("finais de semana")) {
            return {
                icone: "event_busy",
                titulo: "Data não permitida",
                motivo: bruto
            };
        }

        return {
            icone: "lock",
            titulo: tituloBase,
            motivo: acao === "alocar"
                ? "Esta ficha possui pendências de insumos ou utensílios e não pode ser alocada no momento."
                : "Não é possível desalocar esta ficha pois há insumos separados ou utensílios retirados em uso para esta aula."
        };
    },

    abrirModalAviso({
                        titulo = "Ação não permitida",
                        motivo = "",
                        icone = "lock"
                    } = {}) {
        let overlay = document.getElementById("modal-aviso-calendario");

        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "modal-overlay";
            overlay.id = "modal-aviso-calendario";
            overlay.innerHTML = `
                <div class="modal flight-accent">
                    <div class="modal-head">
                        <h3 class="modal-title" id="modal-aviso-titulo" style="display: flex; align-items: center; gap: 8px;">
                            <span class="material-symbols-outlined" id="modal-aviso-icone" style="color: #f2911b;">lock</span>
                            <span></span>
                        </h3>
                        <button type="button" class="modal-close" id="modal-aviso-fechar" aria-label="Fechar">
                            <span class="material-symbols-outlined">close</span>
                        </button>
                    </div>
                    <div style="padding: 20px 0 8px 0;">
                        <p id="modal-aviso-detalhe" style="margin: 0; font-size: 14px; line-height: 1.55; color: #64748b;"></p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-confirm" id="modal-aviso-ok">Entendi</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        }

        const elIcone = overlay.querySelector("#modal-aviso-icone");
        const elTitulo = overlay.querySelector("#modal-aviso-titulo span:last-child");
        const elDetalhe = overlay.querySelector("#modal-aviso-detalhe");
        const btnOk = overlay.querySelector("#modal-aviso-ok");
        const btnFechar = overlay.querySelector("#modal-aviso-fechar");

        if (elIcone) elIcone.textContent = icone;
        if (elTitulo) elTitulo.textContent = titulo;
        if (elDetalhe) elDetalhe.textContent = motivo;

        const fechar = () => {
            overlay.classList.remove("show");
            document.removeEventListener("keydown", onEsc);
        };

        const onEsc = (e) => {
            if (e.key === "Escape") fechar();
        };

        if (btnOk) btnOk.onclick = fechar;
        if (btnFechar) btnFechar.onclick = fechar;
        overlay.onclick = (e) => {
            if (e.target === overlay) fechar();
        };

        document.addEventListener("keydown", onEsc);
        overlay.classList.add("show");
    },

    // =========================================================
    // ALOCAR FICHA (COM TRAVA GLOBAL E VALIDAÇÃO DE DATA)
    // =========================================================
    async alocarFicha(cardElement, idFicha, nomeFicha, dataIsoAlocacao) {
        if (!idFicha || !dataIsoAlocacao) return;

        const validacao = this.verificarDataPermitida(dataIsoAlocacao);
        if (!validacao.permitida) {
            this.abrirModalAviso(
                this.interpretarSituacaoBloqueio(validacao.motivo, "alocar", nomeFicha)
            );
            return;
        }

        const chaveFicha = String(idFicha);
        if (this.state.fichasAlocando.has(chaveFicha)) return;
        if (this.state.cacheAgendamentos.some(a => String(a.idFicha) === chaveFicha)) return;

        this.state.fichasAlocando.add(chaveFicha);

        const idTurma = this.getTurmaId();
        if (cardElement) {
            cardElement.setAttribute("data-loading", "true");
            cardElement.classList.add("is-loading");
            const btnElement = cardElement.querySelector(".btn-fiche-action");
            if (btnElement) {
                btnElement.disabled = true;
                btnElement.classList.add("loading");
                btnElement.innerHTML = '<span class="spinner-btn"></span>';
            }
        }

        const bodyData = new URLSearchParams();
        bodyData.append("idFicha", chaveFicha);
        bodyData.append("id", chaveFicha);
        bodyData.append("idTurma", String(idTurma));
        bodyData.append("data", String(dataIsoAlocacao));

        try {
            const response = await fetch("/calendario/alocar", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: bodyData.toString()
            });

            if (!response.ok) {
                throw new Error((await response.text()) || "Erro ao alocar ficha.");
            }

            const resAlocadas = await fetch(`/calendario/fichas-alocadas?idTurma=${idTurma}`);
            let realIdAgendamento = idFicha;

            if (resAlocadas.ok) {
                const agendamentosBrutos = await resAlocadas.json();
                this.state.cacheAgendamentos = agendamentosBrutos
                    .map(ag => this.extrairAgendamento(ag))
                    .filter(ag => ag.dataIso !== null);

                const recemCriado = this.state.cacheAgendamentos.find(
                    a => String(a.idFicha) === chaveFicha && a.dataIso === dataIsoAlocacao
                );
                if (recemCriado) {
                    realIdAgendamento = recemCriado.idAgendamento;
                }
            } else {
                this.state.cacheAgendamentos.push({
                    idAgendamento: realIdAgendamento,
                    idFicha: idFicha,
                    nome: nomeFicha,
                    dataIso: dataIsoAlocacao
                });
            }

            this.state.fichasAlocando.delete(chaveFicha);
            this.state.cacheDisponiveis = this.state.cacheDisponiveis.filter(
                f => String(f.idFicha) !== chaveFicha
            );
            this.recalcularMapaDeBolinhas();
            this.atualizarBolinhasNoGrid();

            if (this.elements.containerDisponiveis) {
                const cardNaTelaAtual = this.elements.containerDisponiveis.querySelector(
                    `.fiche-card[data-id-ficha="${chaveFicha}"]`
                );
                if (cardNaTelaAtual) cardNaTelaAtual.remove();

                if (!this.elements.containerDisponiveis.querySelector(".fiche-card")) {
                    this.elements.containerDisponiveis.innerHTML = '<p class="crumb-muted msg-vazia">Acervo vazio ou todas já agendadas.</p>';
                }
            }

            if (this.state.dataIsoSelecionada === dataIsoAlocacao && this.elements.containerAlocadas) {
                const msgVaziaAlocadas = this.elements.containerAlocadas.querySelector(".msg-vazia");
                if (msgVaziaAlocadas) msgVaziaAlocadas.remove();

                const jaExisteAlocadoNoDom = this.elements.containerAlocadas.querySelector(
                    `.fiche-card[data-id-ficha="${chaveFicha}"]`
                );
                if (!jaExisteAlocadoNoDom) {
                    const novoCardAlocado = this.criarCardFicha({
                        id: realIdAgendamento,
                        idFicha: idFicha,
                        nome: nomeFicha
                    }, "delete");

                    this.elements.containerAlocadas.appendChild(novoCardAlocado);
                }
            }

        } catch (erro) {
            console.error("Erro na alocação:", erro);
            this.state.fichasAlocando.delete(chaveFicha);
            this.abrirModalAviso(
                this.interpretarSituacaoBloqueio(erro.message, "alocar", nomeFicha)
            );

            if (this.elements.containerDisponiveis) {
                const cardNaTelaAtual = this.elements.containerDisponiveis.querySelector(
                    `.fiche-card[data-id-ficha="${chaveFicha}"]`
                );
                if (cardNaTelaAtual) {
                    cardNaTelaAtual.removeAttribute("data-loading");
                    cardNaTelaAtual.classList.remove("is-loading");
                    const btn = cardNaTelaAtual.querySelector(".btn-fiche-action");
                    if (btn) {
                        btn.classList.remove("loading");
                        btn.disabled = false;
                        btn.innerHTML = '<span class="material-symbols-outlined">add</span>';
                    }
                }
            }
        }
    },

    // =========================================================
    // DESALOCAR FICHA (COM TRAVA GLOBAL ENTRE TODOS OS DIAS)
    // =========================================================
    async desalocarFicha(cardElement, idAgendamento, nomeFicha, idFicha) {
        if (!idAgendamento) return;

        const chaveAgendamento = String(idAgendamento);
        if (this.state.agendamentosDesalocando.has(chaveAgendamento)) return;

        this.state.agendamentosDesalocando.add(chaveAgendamento);
        const dataIsoDesalocacao = this.state.dataIsoSelecionada;

        if (cardElement) {
            cardElement.setAttribute("data-loading", "true");
            cardElement.classList.add("is-loading");
            const btnElement = cardElement.querySelector(".btn-fiche-action");
            if (btnElement) {
                btnElement.disabled = true;
                btnElement.classList.add("loading");
                btnElement.innerHTML = '<span class="spinner-btn"></span>';
            }
        }

        const bodyData = new URLSearchParams();
        bodyData.append("id", chaveAgendamento);

        try {
            const response = await fetch("/calendario/desalocar", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: bodyData.toString()
            });

            if (!response.ok) {
                const erroMsg = await response.text();
                throw new Error(erroMsg || "Erro ao desalocar ficha.");
            }

            const fichaIdReal = idFicha || (cardElement && cardElement.getAttribute("data-id-ficha")) || idAgendamento;

            this.state.agendamentosDesalocando.delete(chaveAgendamento);
            this.state.cacheAgendamentos = this.state.cacheAgendamentos.filter(
                ag => String(ag.idAgendamento) !== chaveAgendamento
            );
            if (!this.state.cacheDisponiveis.some(f => String(f.idFicha) === String(fichaIdReal))) {
                this.state.cacheDisponiveis.push({ idFicha: fichaIdReal, nome: nomeFicha });
            }
            this.recalcularMapaDeBolinhas();
            this.atualizarBolinhasNoGrid();

            if (this.state.dataIsoSelecionada === dataIsoDesalocacao && this.elements.containerAlocadas) {
                const cardAlocadoNaTela = this.elements.containerAlocadas.querySelector(
                    `.fiche-card[data-id="${chaveAgendamento}"]`
                );
                if (cardAlocadoNaTela) cardAlocadoNaTela.remove();

                if (!this.elements.containerAlocadas.querySelector(".fiche-card")) {
                    this.elements.containerAlocadas.innerHTML = '<p class="crumb-muted msg-vazia">Nenhuma aula programada para este dia.</p>';
                }
            }

            if (this.elements.containerDisponiveis) {
                const msgVaziaDisponiveis = this.elements.containerDisponiveis.querySelector(".msg-vazia");
                if (msgVaziaDisponiveis) msgVaziaDisponiveis.remove();

                const jaExisteNoDom = this.elements.containerDisponiveis.querySelector(
                    `.fiche-card[data-id-ficha="${fichaIdReal}"]`
                );
                if (!jaExisteNoDom) {
                    const novoCardDisponivel = this.criarCardFicha({
                        id: fichaIdReal,
                        idFicha: fichaIdReal,
                        nome: nomeFicha
                    }, "append");

                    this.elements.containerDisponiveis.appendChild(novoCardDisponivel);
                }
            }

        } catch (erro) {
            console.error("Erro ao remover ficha:", erro);
            this.state.agendamentosDesalocando.delete(chaveAgendamento);
            this.abrirModalAviso(
                this.interpretarSituacaoBloqueio(erro.message, "desalocar", nomeFicha)
            );

            if (this.elements.containerAlocadas) {
                const cardAlocadoNaTela = this.elements.containerAlocadas.querySelector(
                    `.fiche-card[data-id="${chaveAgendamento}"]`
                );
                if (cardAlocadoNaTela) {
                    cardAlocadoNaTela.removeAttribute("data-loading");
                    cardAlocadoNaTela.classList.remove("is-loading");
                    const btn = cardAlocadoNaTela.querySelector(".btn-fiche-action");
                    if (btn) {
                        btn.classList.remove("loading");
                        btn.disabled = false;
                        btn.innerHTML = '<span class="material-symbols-outlined">close</span>';
                    }
                }
            }
        }
    },

    // =========================================================
    // MONTAGEM DO GRID E BOLINHAS INDICADORAS (COM FILTRO DE BUSCA)
    // =========================================================
    atualizarBolinhasNoGrid() {
        const { grid } = this.elements;
        if (!grid) return;

        const termoBusca = this.normalizarTextoBusca(this.state.termoBusca);
        const filtrando = termoBusca.length > 0;

        // Mapa de quantas fichas correspondem à busca por dataIso
        const matchesPorData = {};
        if (filtrando) {
            this.state.cacheAgendamentos.forEach(ag => {
                if (ag.dataIso && this.normalizarTextoBusca(ag.nome).includes(termoBusca)) {
                    matchesPorData[ag.dataIso] = (matchesPorData[ag.dataIso] || 0) + 1;
                }
            });
        }

        grid.querySelectorAll(".day-cell[data-date]").forEach(celula => {
            const dataIso = celula.getAttribute("data-date");
            const qtdTotal = this.state.alocacoesPorData[dataIso] || 0;
            const qtdMatches = filtrando ? (matchesPorData[dataIso] || 0) : qtdTotal;

            celula.classList.remove("search-match", "search-dimmed");
            if (filtrando) {
                if (qtdMatches > 0) {
                    celula.classList.add("search-match");
                } else {
                    celula.classList.add("search-dimmed");
                }
            }

            const containerAntigo = celula.querySelector(".indicator-dots");
            if (containerAntigo) containerAntigo.remove();

            if (qtdMatches > 0) {
                const dotsContainer = document.createElement("div");
                dotsContainer.className = "indicator-dots";
                Object.assign(dotsContainer.style, {
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    justifyContent: "flex-end",
                    marginLeft: "auto",
                    marginTop: "auto"
                });

                for (let k = 0; k < qtdMatches; k++) {
                    const dot = document.createElement("div");
                    dot.className = "dot orange";
                    Object.assign(dot.style, {
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        flexShrink: "0"
                    });
                    dotsContainer.appendChild(dot);
                }

                celula.appendChild(dotsContainer);
            }
        });
    },

    renderizarGrid() {
        const { grid, indicadorMes } = this.elements;
        if (!grid) return;

        grid.innerHTML = "";
        const { dataAtual } = this.state;
        const ano = dataAtual.getFullYear();
        const mes = dataAtual.getMonth();

        if (indicadorMes) indicadorMes.textContent = `${this.nomesMeses[mes]} ${ano}`;

        const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
        const totalDiasNoMes = new Date(ano, mes + 1, 0).getDate();

        const dataAtualCheck = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(this.state.diaSelecionado).padStart(2, "0")}`;
        if (
            !this.state.diaSelecionado ||
            this.state.diaSelecionado > totalDiasNoMes ||
            !this.verificarDataPermitida(dataAtualCheck).permitida
        ) {
            this.state.diaSelecionado = this.obterPrimeiroDiaValido(ano, mes, 1);
        }

        for (let i = 0; i < primeiroDiaSemana; i++) {
            const espaco = document.createElement("div");
            espaco.className = "day-cell space";
            grid.appendChild(espaco);
        }

        for (let dia = 1; dia <= totalDiasNoMes; dia++) {
            const celula = document.createElement("div");
            celula.className = "day-cell";

            const spanNumero = document.createElement("span");
            spanNumero.textContent = dia;
            celula.appendChild(spanNumero);

            const strMes = String(mes + 1).padStart(2, "0");
            const strDia = String(dia).padStart(2, "0");
            const dataIso = `${ano}-${strMes}-${strDia}`;

            const validacao = this.verificarDataPermitida(dataIso);
            const diaSemana = new Date(ano, mes, dia).getDay();
            const ehFeriado = this.obterFeriados(ano).includes(dataIso);
            const ehFimDeSemana = diaSemana === 0 || diaSemana === 6;

            if (!validacao.permitida) {
                if (ehFeriado) {
                    celula.classList.add("holiday");
                    celula.style.pointerEvents = "none";
                    celula.style.cursor = "not-allowed";
                    celula.title = validacao.motivo;
                } else if (ehFimDeSemana) {
                    celula.classList.add("weekend");
                    celula.style.pointerEvents = "none";
                    celula.style.opacity = "1";
                    celula.style.backgroundColor = "#f8fafc";
                    celula.style.cursor = "not-allowed";
                    celula.title = validacao.motivo;
                    spanNumero.style.color = "#94a3b8";
                    spanNumero.style.opacity = "0.6";
                }
            }

            celula.setAttribute("data-date", dataIso);

            if (dia === this.state.diaSelecionado) {
                celula.classList.add("active-selected");
                this.state.dataIsoSelecionada = dataIso;
            }

            if (validacao.permitida) {
                celula.addEventListener("click", () => {
                    grid.querySelectorAll(".day-cell").forEach(c => c.classList.remove("active-selected"));
                    celula.classList.add("active-selected");
                    this.selecionarDiaInstantaneo(dia);
                });
            }

            grid.appendChild(celula);
        }

        this.atualizarBolinhasNoGrid();
    },

    // =========================================================
    // CRIAÇÃO DO CARD (LIMPO E COM TRAVA DE LOADING)
    // =========================================================
    criarCardFicha(item, acaoOuStatus, acaoOpcional) {
        const acao = acaoOpcional || acaoOuStatus;
        const id = item.id;
        const idFicha = item.idFicha || id;
        const nome = item.nome || "Ficha sem título";

        const estaCarregando = (acao === "append" && this.state.fichasAlocando.has(String(idFicha))) ||
            (acao === "delete" && this.state.agendamentosDesalocando.has(String(id)));

        const card = document.createElement("div");
        card.className = `fiche-card${estaCarregando ? " is-loading" : ""}`;
        card.setAttribute("data-id", id);
        card.setAttribute("data-id-ficha", idFicha);
        if (estaCarregando) {
            card.setAttribute("data-loading", "true");
        }

        const conteudoBotao = estaCarregando
            ? '<span class="spinner-btn"></span>'
            : `<span class="material-symbols-outlined">${acao === "delete" ? "close" : "add"}</span>`;

        card.innerHTML = `
            <div class="fiche-info">
                <p class="fiche-name" style="margin: 0;">${nome}</p>
            </div>
            <button class="btn-fiche-action ${acao}${estaCarregando ? " loading" : ""}" 
                    ${estaCarregando ? "disabled" : ""} 
                    title="${acao === "delete" ? "Remover do agendamento" : "Agendar para este dia"}">
                ${conteudoBotao}
            </button>
        `;

        const btnAcao = card.querySelector(".btn-fiche-action");

        if (acao === "append") {
            btnAcao.addEventListener("click", (e) => {
                e.preventDefault();
                const celulaAtiva = document.querySelector(".day-cell.active-selected");
                const dataIso = celulaAtiva ? celulaAtiva.getAttribute("data-date") : this.state.dataIsoSelecionada;
                if (dataIso) {
                    this.alocarFicha(card, idFicha, nome, dataIso);
                }
            });
        } else if (acao === "delete") {
            btnAcao.addEventListener("click", (e) => {
                e.preventDefault();
                this.desalocarFicha(card, id, nome, idFicha);
            });
        }

        return card;
    }
};

document.addEventListener("DOMContentLoaded", () => CalendarioSIGEC.init());

// ===== CONFIRMAÇÃO DE SAÍDA =====
const btnSair = document.getElementById("btnSair");
const modalSair = document.getElementById("confirmacaoSaida");
const btnNao = document.getElementById("btnNao");
const btnSim = document.getElementById("btnSim");
const formLogout = document.getElementById("formLogout");

if (btnSair && modalSair) { btnSair.addEventListener("click", (e) => { e.preventDefault(); modalSair.classList.add("show"); }); }
if (btnNao && modalSair) { btnNao.addEventListener("click", () => modalSair.classList.remove("show")); }
if (btnSim && formLogout) { btnSim.addEventListener("click", () => formLogout.submit()); }
if (modalSair) { modalSair.addEventListener("click", (e) => { if (e.target === modalSair) modalSair.classList.remove("show"); }); }

// ===== INTERCEPTADOR GLOBAL DE SESSÃO (FORÇA F5 / LOGIN NO RERUN) =====
if (!window.__sigecSessionGuard) {
    window.__sigecSessionGuard = true;

    const fetchOriginal = window.fetch;
    window.fetch = async (...args) => {
        const response = await fetchOriginal(...args);
        if (response.status === 401) {
            window.location.reload();
        }
        return response;
    };

    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            window.location.reload();
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            fetch("/api/notificacoes").catch(() => {});
        }
    });
}