const container = document.getElementById("produtos");
const inputBusca = document.getElementById("input-busca");
const selectCategoria = document.getElementById("select-categoria");
const selectOrdem = document.getElementById("select-ordem");
const resultadoInfo = document.getElementById("resultado-info");

const IMAGEM_INDISPONIVEL = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">' +
    '<rect width="600" height="450" fill="#fce4ec"/>' +
    '<text x="300" y="230" text-anchor="middle" font-family="Arial" font-size="28" fill="#ad4775">Imagem indisponível</text>' +
    '</svg>'
);

// Preenche os campos do formulário com os filtros que estão na URL
function ler_filtros_da_url() {
    const params = new URLSearchParams(window.location.search);

    if (inputBusca) {
        inputBusca.value = params.get("busca") || "";
    }

    if (selectCategoria) {
        selectCategoria.value = params.get("categoria") || "";
    }

    if (selectOrdem) {
        selectOrdem.value = params.get("ordenacao") || "";
    }
}

// Monta os parâmetros de busca a partir dos campos do formulário
function montar_params() {
    const params = new URLSearchParams();

    const valorBusca = inputBusca ? inputBusca.value.trim() : "";
    const valorCategoria = selectCategoria ? selectCategoria.value.trim() : "";
    const valorOrdem = selectOrdem ? selectOrdem.value.trim() : "";

    if (valorBusca) {
        params.set("busca", valorBusca);
    }

    if (valorCategoria) {
        params.set("categoria", valorCategoria);
    }

    if (valorOrdem) {
        params.set("ordenacao", valorOrdem);
    }

    return params;
}

// Atualiza a URL sem recarregar a página (apenas se algo mudou)
function atualizar_url(params) {
    const queryString = params.toString();
    const novaUrl = queryString
        ? window.location.pathname + "?" + queryString
        : window.location.pathname;

    const urlAtual = window.location.pathname + window.location.search;

    if (novaUrl !== urlAtual) {
        window.history.pushState({}, "", novaUrl);
    }
}

function criar_mensagem(texto, classe = "") {
    const mensagem = document.createElement("p");
    mensagem.className = "mensagem " + classe;
    mensagem.textContent = texto;
    return mensagem;
}

function criar_card(produto) {
    const card = document.createElement("article");
    card.className = "card";

    const estoque = Number(produto.estoque ?? produto.quantidade_img ?? 0);
    const nome = produto.nome || "Produto sem nome";
    const descricao = produto.descricao ? String(produto.descricao) : "Sem descrição";

    const imagem = document.createElement("img");
    imagem.src = url_imagem_produto(produto);
    imagem.alt = nome;
    imagem.loading = "lazy";
    imagem.onerror = () => {
        imagem.onerror = null;
        imagem.src = IMAGEM_INDISPONIVEL;
    };

    const categoria = document.createElement("span");
    categoria.className = "categoria-tag";
    categoria.textContent = produto.categoria || "Produto";

    const nomeProduto = document.createElement("h2");
    nomeProduto.className = "nome-produto";
    nomeProduto.textContent = nome;

    const info = document.createElement("div");
    info.className = "info";

    const descricaoEl = document.createElement("p");
    descricaoEl.className = "descricao";
    descricaoEl.textContent = descricao;

    const precoEl = document.createElement("p");
    precoEl.className = "preco";
    precoEl.textContent = formatar_moeda(produto.preco);

    info.append(descricaoEl, precoEl);

    const rodape = document.createElement("div");
    rodape.className = "card-rodape";

    const estoqueEl = document.createElement("span");
    estoqueEl.className = "estoque " + (estoque > 0 ? "estoque-ok" : "estoque-vazio");
    estoqueEl.textContent = estoque > 0 ? estoque + " em estoque" : "Esgotado";

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn_enviar btn-carrinho";
    botao.textContent = estoque > 0 ? "Adicionar ao carrinho" : "Esgotado";
    botao.disabled = estoque <= 0;

    botao.addEventListener("click", () => {
        const resultado = Carrinho.adicionar(produto, 1);

        if (resultado.ok) {
            mostrarToast('✅ "' + nome + '" foi adicionado ao carrinho!', "bg-success");
            return;
        }

        if (resultado.motivo === "estoque") {
            mostrarToast("⚠️ Estoque máximo atingido para este produto (" + resultado.disponivel + ").", "bg-warning");
        } else if (resultado.motivo === "sem_estoque") {
            mostrarToast("❌ Produto sem estoque.", "bg-danger");
        } else {
            mostrarToast("❌ Não foi possível salvar o carrinho neste navegador.", "bg-danger");
        }
    });

    rodape.append(estoqueEl, botao);

    card.append(imagem, categoria, nomeProduto, info, rodape);
    return card;
}

async function carregar_produtos({ atualizarUrl = true } = {}) {
    if (!container) {
        return;
    }

    const params = montar_params();

    if (atualizarUrl) {
        atualizar_url(params);
    }

    container.replaceChildren(criar_mensagem("Carregando produtos...", "carregando"));

    try {
        const resposta = await buscar_produtos(params);

        // Aceita array direto ou objeto { produtos: [...] }
        const produtos = Array.isArray(resposta)
            ? resposta
            : Array.isArray(resposta?.produtos)
                ? resposta.produtos
                : [];

        container.replaceChildren();
        container.className = "grid-produtos";

        if (resultadoInfo) {
            resultadoInfo.textContent = produtos.length === 0
                ? "Nenhum produto encontrado"
                : produtos.length + (produtos.length === 1 ? " produto encontrado" : " produtos encontrados");
        }

        if (produtos.length === 0) {
            container.appendChild(criar_mensagem("❌ Nenhum produto encontrado. Tente outra busca ou categoria."));
            return;
        }

        produtos.forEach((produto) => container.appendChild(criar_card(produto)));
    } catch (error) {
        console.error("Erro ao carregar produtos:", error);

        container.className = "";

        if (resultadoInfo) {
            resultadoInfo.textContent = "";
        }

        container.replaceChildren(
            criar_mensagem("❌ Não foi possível carregar os produtos. Verifique se a API está rodando.")
        );
    }
}

function limpar_filtros() {
    if (inputBusca) inputBusca.value = "";
    if (selectCategoria) selectCategoria.value = "";
    if (selectOrdem) selectOrdem.value = "";
    carregar_produtos();
}

window.addEventListener("DOMContentLoaded", () => {
    ler_filtros_da_url();
    carregar_produtos({ atualizarUrl: false });
});

// Botão voltar/avançar do navegador
window.addEventListener("popstate", () => {
    ler_filtros_da_url();
    carregar_produtos({ atualizarUrl: false });
});
