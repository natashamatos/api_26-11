const listaCarrinho = document.getElementById("lista-carrinho");
const carrinhoVazio = document.getElementById("carrinho-vazio");
const carrinhoConteudo = document.getElementById("carrinho-conteudo");
const carrinhoItensArea = document.getElementById("carrinho-itens-area");
const resumoItens = document.getElementById("resumo-itens");
const resumoSubtotal = document.getElementById("resumo-subtotal");
const resumoTotal = document.getElementById("resumo-total");
const btnLimpar = document.getElementById("btn-limpar");
const btnFinalizar = document.getElementById("btn-finalizar");
const btnConfirmarCompra = document.getElementById("btn-confirmar-compra");
const avisoLogin = document.getElementById("aviso-login");
const modalEl = document.getElementById("modal-compra");
const modalResumo = document.getElementById("modal-resumo");
const compraSucesso = document.getElementById("compra-sucesso");
const sucessoPedido = document.getElementById("sucesso-pedido");
const sucessoResumo = document.getElementById("sucesso-resumo");

const IMAGEM_INDISPONIVEL = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">' +
    '<rect width="300" height="300" fill="#fce4ec"/>' +
    '<text x="150" y="155" text-anchor="middle" font-family="Arial" font-size="18" fill="#ad4775">Sem imagem</text>' +
    '</svg>'
);

function criar_imagem_item(item) {
    const imagem = document.createElement("img");
    imagem.src = url_imagem_produto({ id: item.id });
    imagem.alt = item.nome;
    imagem.loading = "lazy";
    imagem.onerror = () => {
        imagem.onerror = null;
        imagem.src = IMAGEM_INDISPONIVEL;
    };
    return imagem;
}

function criar_item_carrinho(item) {
    const artigo = document.createElement("article");
    artigo.className = "item-carrinho";

    const imagem = criar_imagem_item(item);

    const dados = document.createElement("div");
    dados.className = "item-dados";

    const categoria = document.createElement("span");
    categoria.className = "categoria-tag";
    categoria.textContent = item.categoria || "Produto";

    const nome = document.createElement("h2");
    nome.className = "nome-produto";
    nome.textContent = item.nome;

    const precoUnitario = document.createElement("p");
    precoUnitario.className = "item-preco-unitario";
    precoUnitario.textContent = formatar_moeda(item.preco) + " cada";

    dados.append(categoria, nome, precoUnitario);

    const controles = document.createElement("div");
    controles.className = "item-controles";

    const btnMenos = document.createElement("button");
    btnMenos.type = "button";
    btnMenos.className = "btn-quantidade";
    btnMenos.textContent = "−";
    btnMenos.setAttribute("aria-label", "Diminuir quantidade de " + item.nome);
    btnMenos.disabled = item.quantidade <= 1;
    btnMenos.addEventListener("click", () => alterar_quantidade(item.id, item.quantidade - 1));

    const quantidade = document.createElement("span");
    quantidade.className = "item-quantidade";
    quantidade.textContent = item.quantidade;
    quantidade.setAttribute("aria-label", "Quantidade");

    const btnMais = document.createElement("button");
    btnMais.type = "button";
    btnMais.className = "btn-quantidade";
    btnMais.textContent = "+";
    btnMais.setAttribute("aria-label", "Aumentar quantidade de " + item.nome);
    btnMais.disabled = item.quantidade >= item.estoque;
    btnMais.addEventListener("click", () => alterar_quantidade(item.id, item.quantidade + 1));

    const estoque = document.createElement("span");
    estoque.className = "item-estoque";
    estoque.textContent = item.estoque > 0 ? item.estoque + " disponíveis" : "Sem estoque";

    controles.append(btnMenos, quantidade, btnMais, estoque);

    const subtotal = document.createElement("p");
    subtotal.className = "item-subtotal";
    subtotal.textContent = formatar_moeda(item.preco * item.quantidade);

    const btnRemover = document.createElement("button");
    btnRemover.type = "button";
    btnRemover.className = "btn_link perigo";
    btnRemover.textContent = "Remover";
    btnRemover.addEventListener("click", () => remover_item(item));

    const lateral = document.createElement("div");
    lateral.className = "item-lateral";
    lateral.append(subtotal, btnRemover);

    artigo.append(imagem, dados, controles, lateral);
    return artigo;
}

function alterar_quantidade(id, quantidade) {
    const resultado = Carrinho.alterar(id, quantidade);

    if (!resultado.ok) {
        if (resultado.motivo === "estoque") {
            mostrarToast("⚠️ Só há " + resultado.disponivel + " unidade(s) em estoque.", "bg-warning");
        } else {
            mostrarToast("❌ Não foi possível alterar a quantidade.", "bg-danger");
        }
    }
}

function remover_item(item) {
    const resultado = Carrinho.remover(item.id);

    if (resultado.ok) {
        mostrarToast('🗑️ "' + item.nome + '" foi removido do carrinho.', "bg-info");
    } else {
        mostrarToast("❌ Não foi possível remover o produto.", "bg-danger");
    }
}

function atualizar_resumo(itens) {
    const totalItens = Carrinho.total_itens(itens);
    const total = Carrinho.total_preco(itens);

    if (resumoItens) resumoItens.textContent = totalItens;
    if (resumoSubtotal) resumoSubtotal.textContent = formatar_moeda(total);
    if (resumoTotal) resumoTotal.textContent = formatar_moeda(total);

    if (avisoLogin) {
        avisoLogin.hidden = esta_logado();
    }

    if (btnFinalizar) {
        btnFinalizar.disabled = itens.length === 0;
    }
}

function renderizar() {
    const itens = Carrinho.obter();
    const vazio = itens.length === 0;

    if (carrinhoVazio) carrinhoVazio.hidden = !vazio;
    if (carrinhoItensArea) carrinhoItensArea.hidden = vazio;

    listaCarrinho.replaceChildren();

    if (!vazio) {
        itens.forEach((item) => listaCarrinho.appendChild(criar_item_carrinho(item)));
    }

    atualizar_resumo(itens);
}

// Busca os preços e estoques atuais na API e ajusta o carrinho local
async function sincronizar_carrinho() {
    const itens = Carrinho.obter();

    if (itens.length === 0) {
        return;
    }

    try {
        const produtos = await buscar_produtos();

        if (!Array.isArray(produtos)) {
            return;
        }

        const mapa = new Map(produtos.map((produto) => [Number(produto.id), produto]));
        const removidos = [];
        let alterou = false;

        const atualizados = itens.map((item) => {
            const produto = mapa.get(item.id);

            if (!produto) {
                removidos.push(item.nome);
                alterou = true;
                return null;
            }

            const estoque = Number(produto.estoque ?? produto.quantidade_img ?? 0);

            if (estoque < 1) {
                removidos.push(item.nome);
                alterou = true;
                return null;
            }

            const quantidade = Math.min(item.quantidade, estoque);
            const preco = Number(produto.preco);

            if (preco !== item.preco || estoque !== item.estoque || quantidade !== item.quantidade) {
                alterou = true;
            }

            return {
                ...item,
                nome: produto.nome || item.nome,
                preco,
                categoria: produto.categoria || item.categoria,
                estoque,
                quantidade
            };
        }).filter(Boolean);

        if (alterou) {
            Carrinho.definir(atualizados);

            if (removidos.length > 0) {
                mostrarToast("⚠️ Sem estoque e removido(s) do carrinho: " + removidos.join(", "), "bg-warning");
            } else {
                mostrarToast("Preços e estoque do carrinho foram atualizados.", "bg-info");
            }
        }
    } catch {
        // Se a API estiver fora do ar, mantém os dados locais
    }
}

function montar_resumo_modal(itens) {
    modalResumo.replaceChildren();

    const lista = document.createElement("ul");
    lista.className = "modal-lista";

    itens.forEach((item) => {
        const li = document.createElement("li");
        const descricao = document.createElement("span");
        descricao.textContent = item.quantidade + "x " + item.nome;
        const valor = document.createElement("strong");
        valor.textContent = formatar_moeda(item.preco * item.quantidade);
        li.append(descricao, valor);
        lista.appendChild(li);
    });

    const total = document.createElement("p");
    total.className = "modal-total";
    total.textContent = "Total: " + formatar_moeda(Carrinho.total_preco(itens));

    modalResumo.append(lista, total);
}

function abrir_modal_compra() {
    const itens = Carrinho.obter();

    if (itens.length === 0) {
        mostrarToast("Seu carrinho está vazio.", "bg-warning");
        return;
    }

    montar_resumo_modal(itens);
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function mostrar_sucesso(compra) {
    const quantidade = (compra.itens || []).reduce((total, item) => total + item.quantidade, 0);

    if (carrinhoConteudo) carrinhoConteudo.hidden = true;
    if (compraSucesso) compraSucesso.hidden = false;
    if (sucessoPedido) sucessoPedido.textContent = "#" + compra.pedido_id;
    if (sucessoResumo) {
        sucessoResumo.textContent = quantidade + " item(ns) • Total " + formatar_moeda(compra.total);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function confirmar_compra() {
    const itens = Carrinho.obter();

    if (itens.length === 0) {
        mostrarToast("Seu carrinho está vazio.", "bg-warning");
        return;
    }

    btnConfirmarCompra.disabled = true;
    btnConfirmarCompra.textContent = "Processando...";

    try {
        const compra = await finalizar_compra(
            itens.map((item) => ({ id: item.id, quantidade: item.quantidade }))
        );

        const instanciaModal = bootstrap.Modal.getInstance(modalEl);
        if (instanciaModal) instanciaModal.hide();

        Carrinho.limpar();
        mostrar_sucesso(compra);
        mostrarToast("✅ Compra realizada com sucesso!", "bg-success");
    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            mostrarToast("Sua sessão expirou. Entre na sua conta novamente.", "bg-danger");
            setTimeout(() => ir_para_login("carrinho.html"), 1600);
        } else if (error.status === 409) {
            mostrarToast("⚠️ " + error.message, "bg-warning");
            sincronizar_carrinho();
        } else {
            mostrarToast("❌ " + error.message, "bg-danger");
        }
    } finally {
        btnConfirmarCompra.disabled = false;
        btnConfirmarCompra.textContent = "Confirmar compra";
    }
}

if (btnLimpar) {
    btnLimpar.addEventListener("click", () => {
        if (Carrinho.obter().length === 0) {
            return;
        }

        if (window.confirm("Remover todos os produtos do carrinho?")) {
            Carrinho.limpar();
            mostrarToast("Carrinho esvaziado.", "bg-info");
        }
    });
}

if (btnFinalizar) {
    btnFinalizar.addEventListener("click", () => {
        if (Carrinho.obter().length === 0) {
            mostrarToast("Seu carrinho está vazio.", "bg-warning");
            return;
        }

        if (!esta_logado()) {
            mostrarToast("Entre na sua conta para finalizar a compra.", "bg-warning");
            setTimeout(() => ir_para_login("carrinho.html"), 1200);
            return;
        }

        abrir_modal_compra();
    });
}

if (btnConfirmarCompra) {
    btnConfirmarCompra.addEventListener("click", confirmar_compra);
}

// Sempre que o carrinho mudar (inclusive em outra aba), redesenha a tela
window.addEventListener("carrinho:atualizado", renderizar);
window.addEventListener("storage", (evento) => {
    if (evento.key === Carrinho.CHAVE || evento.key === null) {
        renderizar();
    }
});

renderizar();
sincronizar_carrinho();
