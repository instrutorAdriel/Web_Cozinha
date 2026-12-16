window.ChecklistUtensilioModule = (() => {
    const LIMITE_SCROLL = 10;
    const $ = id => document.getElementById(id);

    let fichaIdAtual = null;
    let turmaIdAtual = null;
    let cursoFichaIdAtual = null;
    let nomeFichaAtual = '';
    let nomeTurmaAtual = '';
    let itensAtuais = [];
    let utensilioIdsParaDevolucao = [];
    let inicializado = false;
    let requisicaoAtual = 0;

    function limparCamposSolicitacaoExtra() {
        if ($('util-name')) $('util-name').value = '';
        if ($('util-qtd')) $('util-qtd').value = '';
        if ($('util-obs')) $('util-obs').value = '';
    }

    function obterItensNaoProntosSelecionados() {
        const idsMarcados = obterSelecionados()
            .map(cb => Number(cb.dataset.utensilioId))
            .filter(id => Number.isInteger(id) && id > 0);

        return itensAtuais.filter(item => {
            if (!idsMarcados.includes(Number(item.idUtensilio))) return false;
            const estado = (item.estadoAtual || 'PRONTO').toUpperCase();
            return estado !== 'PRONTO';
        });
    }

    function abrirSolicitacaoExtraComItens(itensSelecionados) {
        const modalUtil = $('util-modal');
        if (!modalUtil) return;

        limparCamposSolicitacaoExtra();

        if (Array.isArray(itensSelecionados) && itensSelecionados.length > 0) {
            const nomes = itensSelecionados.map(i => i.nomeUtensilio).filter(Boolean);
            const detalhes = itensSelecionados.map(i => {
                const estado = (i.estadoAtual || '').toUpperCase();
                const obs = i.observacao ? ` — Obs: ${i.observacao}` : '';
                return `${i.nomeUtensilio} (${estado}${obs})`;
            });

            if ($('util-name')) {
                $('util-name').value = nomes.length === 1 ? nomes[0] : nomes.join(', ');
            }
            if ($('util-obs')) {
                $('util-obs').value = `Solicitação extra: ${detalhes.join('; ')}`;
            }
            if ($('util-qtd')) {
                $('util-qtd').value = '1';
            }
        }

        fecharModalDevolucao();
        modalUtil.classList.add('show');
        $('util-name')?.focus();
    }

    function abrirModalAviso({
                                 titulo = 'Ação não permitida',
                                 motivo = '',
                                 icone = 'lock',
                                 itensParaExtra = null
                             } = {}) {
        let overlay = $('modal-aviso-checklist-utensilio');

        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'modal-overlay';
            overlay.id = 'modal-aviso-checklist-utensilio';
            overlay.innerHTML = `
                <div class="modal flight-accent">
                    <div class="modal-head">
                        <h3 class="modal-title" id="modal-aviso-util-titulo" style="display: flex; align-items: center; gap: 8px;">
                            <span class="material-symbols-outlined" id="modal-aviso-util-icone" style="color: #f2911b;">lock</span>
                            <span></span>
                        </h3>
                        <button type="button" class="modal-close" id="modal-aviso-util-fechar" aria-label="Fechar">
                            <span class="material-symbols-outlined">close</span>
                        </button>
                    </div>
                    <div style="padding: 20px 0 8px 0;">
                        <p id="modal-aviso-util-detalhe" style="margin: 0; font-size: 14px; line-height: 1.55; color: #64748b;"></p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-ghost" id="modal-aviso-util-extra" style="display: none;">Solicitar Utensílio Extra</button>
                        <button type="button" class="btn-confirm" id="modal-aviso-util-ok">Entendi</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        }

        const elIcone = overlay.querySelector('#modal-aviso-util-icone');
        const elTitulo = overlay.querySelector('#modal-aviso-util-titulo span:last-child');
        const elDetalhe = overlay.querySelector('#modal-aviso-util-detalhe');
        const btnExtra = overlay.querySelector('#modal-aviso-util-extra');
        const btnOk = overlay.querySelector('#modal-aviso-util-ok');
        const btnFechar = overlay.querySelector('#modal-aviso-util-fechar');

        if (elIcone) elIcone.textContent = icone;
        if (elTitulo) elTitulo.textContent = titulo;
        if (elDetalhe) elDetalhe.textContent = motivo;

        const fechar = () => {
            overlay.classList.remove('show');
            document.removeEventListener('keydown', onEsc);
        };

        const onEsc = (e) => {
            if (e.key === 'Escape') fechar();
        };

        if (btnExtra) {
            const temItens = Array.isArray(itensParaExtra) && itensParaExtra.length > 0;
            btnExtra.style.display = temItens ? '' : 'none';
            btnExtra.onclick = temItens
                ? () => {
                    fechar();
                    abrirSolicitacaoExtraComItens(itensParaExtra);
                }
                : null;
        }

        if (btnOk) btnOk.onclick = fechar;
        if (btnFechar) btnFechar.onclick = fechar;
        overlay.onclick = (e) => {
            if (e.target === overlay) fechar();
        };

        document.addEventListener('keydown', onEsc);
        overlay.classList.add('show');
    }

    function init() {
        if (inicializado) return;
        inicializado = true;

        const btnAddUtil = $('btn-add-util');
        const btnMarcarTudo = $('btn-marcar-tudo-utensilios');
        const btnRetirar = $('btn-finish-utensilios');
        const btnAbrirDevolucao = $('btn-devolucao-utensilios');
        const btnSalvarDevolucao = $('devolucao-save');
        const btnFecharDevolucao = $('devolucao-close');
        const btnCancelarDevolucao = $('devolucao-cancel');
        const modalDevolucao = $('devolucao-modal');

        if (btnMarcarTudo) {
            btnMarcarTudo.addEventListener('click', (e) => {
                e.preventDefault();
                alternarMarcarTodos();
            });
        }

        if (btnAddUtil) {
            btnAddUtil.addEventListener('click', () => {
                limparCamposSolicitacaoExtra();
            }, true);
        }

        if (btnMarcarTudo) {
            btnMarcarTudo.addEventListener('click', (e) => {
                e.preventDefault();
                alternarMarcarTodos();
            });
        }

        if (btnRetirar) {
            btnRetirar.addEventListener('click', (e) => {
                e.preventDefault();
                confirmarRetirada();
            });
        }

        if (btnAbrirDevolucao) {
            btnAbrirDevolucao.addEventListener('click', (e) => {
                e.preventDefault();
                abrirModalDevolucao();
            });
        }

        if (btnSalvarDevolucao) {
            btnSalvarDevolucao.addEventListener('click', (e) => {
                e.preventDefault();
                confirmarDevolucao();
            });
        }

        if (btnFecharDevolucao) btnFecharDevolucao.addEventListener('click', fecharModalDevolucao);
        if (btnCancelarDevolucao) btnCancelarDevolucao.addEventListener('click', fecharModalDevolucao);

        if (modalDevolucao) {
            modalDevolucao.addEventListener('click', (e) => {
                if (e.target === modalDevolucao) fecharModalDevolucao();
            });
        }
    }

    function alternarMarcarTodos() {
        const lista = $('util-checklist');
        if (!lista) return;

        const habilitados = Array.from(
            lista.querySelectorAll('input[type="checkbox"]:not(:disabled)')
        );
        if (habilitados.length === 0) return;

        const todosMarcados = habilitados.every(cb => cb.checked);
        habilitados.forEach(cb => {
            cb.checked = !todosMarcados;
        });

        atualizarProgresso();
    }

    function resolverIdTurma(turma = null) {
        const idTurmaRecebido = turma?.idTurma ?? turma?.id;
        if (idTurmaRecebido != null && idTurmaRecebido !== '') {
            const num = Number(idTurmaRecebido);
            if (Number.isInteger(num) && num > 0) return num;
        }

        const selectTurma = $('turma-select') || $('select-turma') || $('turma');
        if (selectTurma && selectTurma.value && selectTurma.value !== 'todas' && selectTurma.value !== 'selected') {
            const num = Number(selectTurma.value);
            if (Number.isInteger(num) && num > 0) return num;
        }

        return null;
    }

    async function carregar(ficha, turma = null) {
        init();

        fichaIdAtual = ficha?.id ?? ficha?.idFicha ?? null;
        nomeFichaAtual = ficha?.nomeFicha || ficha?.nome || 'Receita sem nome';
        turmaIdAtual = resolverIdTurma(turma);
        nomeTurmaAtual = turma ? (turma.nomeTurma || turma.nome || '') : '';

        if ($('util-recipe-name')) $('util-recipe-name').textContent = nomeFichaAtual;
        if ($('util-turma-badge')) $('util-turma-badge').textContent = nomeTurmaAtual || 'N/D';

        if (!fichaIdAtual) {
            limpar();
            return;
        }

        const seq = ++requisicaoAtual;
        const queryTurma = turmaIdAtual ? `?idTurma=${encodeURIComponent(turmaIdAtual)}` : '';

        try {
            const res = await fetch(`/api/checklist-utensilios/ficha/${encodeURIComponent(fichaIdAtual)}${queryTurma}`, {
                cache: 'no-store'
            });

            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                throw new Error(body.erro || `Erro HTTP ${res.status}`);
            }

            const dados = await res.json();
            if (seq !== requisicaoAtual) return;

            itensAtuais = Array.isArray(dados) ? dados : [];
            const itemComCf = itensAtuais.find(i => i.idCursoFicha != null);
            cursoFichaIdAtual = itemComCf ? Number(itemComCf.idCursoFicha) : null;
            utensilioIdsParaDevolucao = [];

            renderizarLista();
        } catch (err) {
            if (seq !== requisicaoAtual) return;
            console.error('[ChecklistUtensilio] Erro ao carregar:', err);
            const lista = $('util-checklist');
            if (lista) {
                lista.innerHTML = `<p style="padding:12px; color:#b91c1c; text-align:center;">Erro ao carregar utensílios.</p>`;
            }
        }
    }

    function limpar() {
        requisicaoAtual++;
        fichaIdAtual = null;
        turmaIdAtual = null;
        cursoFichaIdAtual = null;
        nomeFichaAtual = '';
        nomeTurmaAtual = '';
        itensAtuais = [];
        utensilioIdsParaDevolucao = [];

        $('btn-solicitar-extra-avaria')?.remove();
        if ($('util-checklist')) $('util-checklist').innerHTML = '';
        if ($('util-recipe-name')) $('util-recipe-name').textContent = 'Nenhuma Aula disponível';
        if ($('util-turma-badge')) $('util-turma-badge').textContent = 'N/D';
        atualizarProgresso();
    }

    function montarTagStatus(item) {
        const estado = (item.estadoAtual || 'PRONTO').toUpperCase();
        if (item.emUso) {
            return `<span class="estoque-tag" style="background-color:#e0f2fe; color:#0284c7; border:1px solid #bae6fd;">Em Uso</span>`;
        }
        if (estado === 'DANIFICADO') {
            return `<span class="estoque-tag falta">Danificado</span>`;
        }
        if (estado === 'EM_MANUTENCAO') {
            return `<span class="estoque-tag baixo">Manutenção</span>`;
        }
        return `<span class="estoque-tag ok">Pronto</span>`;
    }

    function renderizarLista() {
        const lista = $('util-checklist');
        if (!lista) return;

        if (!itensAtuais.length) {
            lista.innerHTML = `<p style="padding:12px; color:#64748b; text-align:center;">Nenhum utensílio vinculado a esta ficha.</p>`;
            lista.classList.remove('is-scrollable');
            atualizarProgresso();
            return;
        }

        lista.innerHTML = itensAtuais.map(item => {
            const estado = (item.estadoAtual || 'PRONTO').toUpperCase();
            const emUso = Boolean(item.emUso);
            const bloqueadoPorEstado = estado !== 'PRONTO';
            const classeItem = estado === 'DANIFICADO'
                ? 'estoque-falta'
                : (estado === 'EM_MANUTENCAO' ? 'estoque-baixo' : '');
            const obsAttr = item.observacao
                ? `title="${String(item.observacao).replace(/"/g, '"')}"`
                : '';

            return `
                <label class="check-item ${classeItem}"
                       data-utensilio-id="${item.idUtensilio ?? ''}"
                       data-bloqueado="${bloqueadoPorEstado}"
                       ${obsAttr}
                       style="user-select: none; -webkit-user-select: none; ${bloqueadoPorEstado ? 'opacity: 0.75; cursor: pointer;' : 'cursor: pointer;'}">
                    <input type="checkbox"
                           data-utensilio-id="${item.idUtensilio ?? ''}"
                           data-estado="${estado}"
                           data-em-uso="${emUso}"
                           ${bloqueadoPorEstado ? 'disabled' : ''}>
                    <span class="check-box"><span class="material-symbols-outlined">check</span></span>
                    <span class="check-label" style="user-select: none; -webkit-user-select: none;">${item.nomeUtensilio}</span>
                    ${montarTagStatus(item)}
                    <span class="check-qty" style="user-select: none; -webkit-user-select: none;">${item.quantidade} un</span>
                </label>
            `;
        }).join('');

        lista.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });

        lista.classList.toggle('is-scrollable', itensAtuais.length > LIMITE_SCROLL);

        lista.querySelectorAll('.check-item').forEach(cardItem => {
            cardItem.addEventListener('mousedown', (e) => {
                if (e.detail > 1) {
                    e.preventDefault();
                }
            });
        });

        lista.querySelectorAll('input[type="checkbox"]:not(:disabled)').forEach(cb => {
            cb.addEventListener('change', atualizarProgresso);
        });

        lista.querySelectorAll('.check-item[data-bloqueado="true"]').forEach(cardItem => {
            cardItem.addEventListener('click', (e) => {
                e.preventDefault();
                const idUtensilio = Number(cardItem.dataset.utensilioId);
                const item = itensAtuais.find(i => Number(i.idUtensilio) === idUtensilio);
                if (!item) return;

                const estado = (item.estadoAtual || '').toUpperCase();
                const rotuloEstado = estado === 'DANIFICADO' ? 'Danificado' : 'Em Manutenção';
                const obsTexto = item.observacao ? ` Observação registrada: ${item.observacao}` : '';

                abrirModalAviso({
                    titulo: `Utensílio ${rotuloEstado}`,
                    motivo: `O item "${item.nomeUtensilio}" está com status ${rotuloEstado} e não pode ser selecionado para retirada.${obsTexto}`,
                    icone: 'build',
                    itensParaExtra: [item]
                });
            });
        });

        atualizarProgresso();
    }

    function atualizarProgresso() {
        const lista = $('util-checklist');
        const elText = $('util-progress-text');
        const elPct = $('util-progress-pct');
        const elBar = $('util-progress-bar');
        const btnMarcarTudo = $('btn-marcar-tudo-utensilios');

        if (!lista) return;
        const checkboxes = lista.querySelectorAll('input[type="checkbox"]:not(:disabled)');
        const total = lista.querySelectorAll('input[type="checkbox"]').length;
        const done = lista.querySelectorAll('input[type="checkbox"]:checked').length;
        const pct = total ? Math.round((done / total) * 100) : 0;

        if (elText) elText.textContent = `${done} de ${total} itens marcados`;
        if (elPct) elPct.textContent = pct;
        if (elBar) elBar.style.width = `${pct}%`;

        if (btnMarcarTudo) {
            const label = btnMarcarTudo.querySelector('.btn-marcar-tudo-label');
            const habilitados = Array.from(
                lista.querySelectorAll('input[type="checkbox"]:not(:disabled)')
            );

            if (habilitados.length === 0) {
                btnMarcarTudo.disabled = true;
                if (label) label.textContent = 'Marcar tudo';
            } else {
                btnMarcarTudo.disabled = false;
                const todosMarcados = habilitados.every(cb => cb.checked);
                if (label) label.textContent = todosMarcados ? 'Desmarcar tudo' : 'Marcar tudo';
            }
        }
    }

    function obterSelecionados() {
        return Array.from(document.querySelectorAll('#util-checklist input[type="checkbox"]:not(:disabled):checked'));
    }

    async function confirmarRetirada() {
        const marcados = obterSelecionados();
        if (marcados.length === 0) {
            abrirModalAviso({
                titulo: 'Nenhum item selecionado',
                motivo: 'Selecione pelo menos um utensílio para confirmar a retirada.',
                icone: 'info'
            });
            return;
        }

        if (!cursoFichaIdAtual) {
            abrirModalAviso({
                titulo: 'Vínculo não identificado',
                motivo: 'Não foi possível identificar o vínculo curso_ficha para esta turma e receita.',
                icone: 'lock'
            });
            return;
        }

        const itensNaoProntos = obterItensNaoProntosSelecionados();
        if (itensNaoProntos.length > 0) {
            abrirModalAviso({
                titulo: 'Retirada não permitida',
                motivo: 'Há utensílios selecionados que não estão com status PRONTO.',
                icone: 'lock',
                itensParaExtra: itensNaoProntos
            });
            return;
        }

        if (marcados.some(cb => cb.dataset.emUso === 'true')) {
            abrirModalAviso({
                titulo: 'Utensílio já em uso',
                motivo: 'Um ou mais utensílios selecionados já estão Em Uso.',
                icone: 'lock'
            });
            return;
        }

        const utensilioIds = marcados
            .map(cb => Number(cb.dataset.utensilioId))
            .filter(id => Number.isInteger(id) && id > 0);

        if (utensilioIds.length === 0) {
            abrirModalAviso({
                titulo: 'Seleção inválida',
                motivo: 'Não foi possível identificar os utensílios selecionados.',
                icone: 'lock'
            });
            return;
        }

        const btn = $('btn-finish-utensilios');
        if (btn) {
            btn.textContent = 'Processando...';
            btn.disabled = true;
        }

        try {
            const res = await fetch('/api/checklist-utensilios/retirada', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idCursoFicha: cursoFichaIdAtual,
                    utensilioIds
                })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.erro || `Erro HTTP ${res.status}`);
            }

            await carregar(
                { id: fichaIdAtual, nomeFicha: nomeFichaAtual },
                { id: turmaIdAtual, nomeTurma: nomeTurmaAtual }
            );
        } catch (err) {
            console.error('[ChecklistUtensilio] Erro na retirada:', err);
            abrirModalAviso({
                titulo: 'Operação não concluída',
                motivo: err.message || 'Erro ao registrar retirada no banco de dados.',
                icone: 'lock'
            });
        } finally {
            if (btn) {
                btn.textContent = 'Confirmar Utensílios';
                btn.disabled = false;
            }
        }
    }

    function abrirModalDevolucao() {
        const marcados = obterSelecionados();
        if (marcados.length === 0) {
            abrirModalAviso({
                titulo: 'Nenhum item selecionado',
                motivo: 'Selecione pelo menos um utensílio para registrar a devolução.',
                icone: 'info'
            });
            return;
        }

        const invalido = marcados.some(
            cb => cb.dataset.emUso !== 'true' && cb.dataset.estado === 'PRONTO'
        );
        if (invalido) {
            abrirModalAviso({
                titulo: 'Devolução não permitida',
                motivo: 'Só é possível devolver utensílios que estão Em Uso ou pendentes de manutenção/avaria.',
                icone: 'lock'
            });
            return;
        }

        utensilioIdsParaDevolucao = marcados
            .map(cb => Number(cb.dataset.utensilioId))
            .filter(id => Number.isInteger(id) && id > 0);

        if (utensilioIdsParaDevolucao.length === 0) {
            abrirModalAviso({
                titulo: 'Seleção inválida',
                motivo: 'Não foi possível identificar os utensílios selecionados para devolução.',
                icone: 'lock'
            });
            return;
        }

        const nomes = itensAtuais
            .filter(item => utensilioIdsParaDevolucao.includes(Number(item.idUtensilio)))
            .map(item => item.nomeUtensilio);

        if ($('devolucao-nome-util')) $('devolucao-nome-util').value = nomes.join(', ');
        if ($('devolucao-estado')) $('devolucao-estado').value = 'PRONTO';
        if ($('devolucao-obs')) $('devolucao-obs').value = 'Devolvido.';

        $('devolucao-modal')?.classList.add('show');
    }

    function fecharModalDevolucao() {
        $('devolucao-modal')?.classList.remove('show');
    }

    async function confirmarDevolucao() {
        if (utensilioIdsParaDevolucao.length === 0) return;

        if (!cursoFichaIdAtual) {
            abrirModalAviso({
                titulo: 'Vínculo não identificado',
                motivo: 'Não foi possível identificar o vínculo curso_ficha para esta turma e receita.',
                icone: 'lock'
            });
            return;
        }

        const estadoAtual = $('devolucao-estado')?.value || 'PRONTO';
        const observacao = $('devolucao-obs')?.value.trim() || '';
        const btn = $('devolucao-save');

        if (btn) {
            btn.textContent = 'Processando...';
            btn.disabled = true;
        }

        try {
            const res = await fetch('/api/checklist-utensilios/devolucao', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idCursoFicha: cursoFichaIdAtual,
                    utensilioIds: utensilioIdsParaDevolucao,
                    estadoAtual,
                    observacao
                })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.erro || `Erro HTTP ${res.status}`);
            }

            fecharModalDevolucao();
            utensilioIdsParaDevolucao = [];

            await carregar(
                { id: fichaIdAtual, nomeFicha: nomeFichaAtual },
                { id: turmaIdAtual, nomeTurma: nomeTurmaAtual }
            );
        } catch (err) {
            console.error('[ChecklistUtensilio] Erro na devolução:', err);
            abrirModalAviso({
                titulo: 'Operação não concluída',
                motivo: err.message || 'Erro ao registrar devolução no banco de dados.',
                icone: 'lock'
            });
        } finally {
            if (btn) {
                btn.textContent = 'Confirmar Devolução';
                btn.disabled = false;
            }
        }
    }

    document.addEventListener('DOMContentLoaded', init);

    return { carregar, limpar };
})();