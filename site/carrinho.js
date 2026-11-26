// Carrinho de compras persistido no LocalStorage
const Carrinho = (() => {
    const CHAVE = "carrinho";
    const EVENTO = "carrinho:atualizado";
    const ESTOQUE_DESCONHECIDO = 999;

    function numero(valor, padrao = 0) {
        const convertido = Number(valor);
        return Number.isFinite(convertido) ? convertido : padrao;
    }

    function normalizar_item(item = {}) {
        // Aceita também os nomes usados por versões anteriores do carrinho.
        const estoque = Math.max(0, Math.trunc(numero(
            item.estoque ?? item.quantidade_img ?? item.disponivel,
            ESTOQUE_DESCONHECIDO
        )));

        return {
            id: Math.trunc(numero(item.id ?? item.produto_id ?? item.productId)),
            nome: String(item.nome ?? item.name ?? "Produto"),
            preco: numero(item.preco ?? item.price),
            categoria: String(item.categoria ?? item.category ?? ""),
            imagem: String(item.imagem ?? item.caminho_img ?? item.image ?? ""),
            estoque,
            quantidade: Math.max(1, Math.trunc(numero(item.quantidade ?? item.quantity, 1)))
        };
    }

    function ler() {
        try {
            const bruto = JSON.parse(localStorage.getItem(CHAVE) || "[]");
            // Algumas versões antigas gravavam os itens dentro de uma propriedade.
            const itens = Array.isArray(bruto)
                ? bruto
                : Array.isArray(bruto?.itens)
                    ? bruto.itens
                    : Array.isArray(bruto?.produtos)
                        ? bruto.produtos
                        : [];

            return itens
                .map(normalizar_item)
                .filter((item) => item.id > 0 && item.quantidade > 0);
        } catch {
            return [];
        }
    }

    function notificar(itens) {
        window.dispatchEvent(new CustomEvent(EVENTO, { detail: { itens } }));
    }

    function salvar(itens) {
        try {
            localStorage.setItem(CHAVE, JSON.stringify(itens));
            notificar(itens);
            return true;
        } catch {
            return false;
        }
    }

    function adicionar(produto, quantidade = 1) {
        const novoItem = normalizar_item({ ...produto, quantidade });
        const itens = ler();
        const existente = itens.find((item) => item.id === novoItem.id);
        const estoque = Math.min(
            novoItem.estoque,
            existente ? existente.estoque : novoItem.estoque
        );

        if (novoItem.id < 1) {
            return { ok: false, motivo: "produto_invalido" };
        }

        if (estoque < 1) {
            return { ok: false, motivo: "sem_estoque", disponivel: 0 };
        }

        const novaQuantidade = (existente ? existente.quantidade : 0) + novoItem.quantidade;

        if (novaQuantidade > estoque) {
            return { ok: false, motivo: "estoque", disponivel: estoque };
        }

        if (existente) {
            existente.nome = novoItem.nome;
            existente.preco = novoItem.preco;
            existente.categoria = novoItem.categoria;
            existente.imagem = novoItem.imagem;
            existente.estoque = estoque;
            existente.quantidade = novaQuantidade;
        } else {
            itens.push({ ...novoItem, estoque, quantidade: novaQuantidade });
        }

        if (!salvar(itens)) {
            return { ok: false, motivo: "armazenamento" };
        }

        return { ok: true, quantidade: novaQuantidade };
    }

    function alterar(id, quantidade) {
        const itens = ler();
        const item = itens.find((produto) => produto.id === Number(id));

        if (!item) {
            return { ok: false, motivo: "nao_encontrado" };
        }

        const novaQuantidade = Math.trunc(numero(quantidade, 1));

        if (novaQuantidade < 1) {
            return remover(id);
        }

        if (novaQuantidade > item.estoque) {
            return { ok: false, motivo: "estoque", disponivel: item.estoque };
        }

        item.quantidade = novaQuantidade;

        if (!salvar(itens)) {
            return { ok: false, motivo: "armazenamento" };
        }

        return { ok: true, quantidade: novaQuantidade };
    }

    function remover(id) {
        const itens = ler().filter((item) => item.id !== Number(id));

        if (!salvar(itens)) {
            return { ok: false, motivo: "armazenamento" };
        }

        return { ok: true };
    }

    function limpar() {
        try {
            localStorage.removeItem(CHAVE);
        } catch {
            // ignora falha do LocalStorage
        }
        notificar([]);
    }

    function definir(itens) {
        const normalizados = (Array.isArray(itens) ? itens : [])
            .map(normalizar_item)
            .filter((item) => item.id > 0 && item.quantidade > 0);

        return salvar(normalizados);
    }

    function total_itens(itens = ler()) {
        return itens.reduce((total, item) => total + item.quantidade, 0);
    }

    function total_preco(itens = ler()) {
        const total = itens.reduce((soma, item) => soma + item.preco * item.quantidade, 0);
        return Math.round(total * 100) / 100;
    }

    function quantidade_de(id) {
        const item = ler().find((produto) => produto.id === Number(id));
        return item ? item.quantidade : 0;
    }

    return {
        CHAVE,
        EVENTO,
        obter: ler,
        adicionar,
        alterar,
        remover,
        limpar,
        definir,
        total_itens,
        total_preco,
        quantidade_de
    };
})();
