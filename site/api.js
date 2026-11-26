const LINK_API = "http://localhost:3000";

class ErroApi extends Error {
    constructor(mensagem, status) {
        super(mensagem);
        this.name = "ErroApi";
        this.status = status;
    }
}

// --------------------------------------------------------------- sessão

function obter_token() {
    return localStorage.getItem("token");
}

function obter_nome_cliente() {
    return localStorage.getItem("nome_cliente");
}

function esta_logado() {
    return Boolean(obter_token() && obter_nome_cliente());
}

function salvar_sessao(nome, token) {
    localStorage.setItem("nome_cliente", nome);
    localStorage.setItem("token", token);
}

function limpar_sessao() {
    localStorage.removeItem("nome_cliente");
    localStorage.removeItem("token");
}

// --------------------------------------------------------------- requisições

async function requisicao(rota, { metodo = "GET", corpo, autenticado = false } = {}) {
    const headers = {};

    if (corpo !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (autenticado) {
        const token = obter_token();

        if (!token) {
            throw new ErroApi("Você precisa entrar na sua conta.", 401);
        }

        headers["Authorization"] = "Bearer " + token;
    }

    let resposta;

    try {
        resposta = await fetch(LINK_API + rota, {
            method: metodo,
            headers,
            body: corpo !== undefined ? JSON.stringify(corpo) : undefined
        });
    } catch {
        throw new ErroApi("Não foi possível conectar com o servidor. Verifique se a API está rodando.", 0);
    }

    const dados = await resposta.json().catch(() => null);

    if (!resposta.ok) {
        const mensagem = dados?.erro || dados?.msg || dados?.mensagem || "Erro inesperado na API";
        throw new ErroApi(mensagem, resposta.status);
    }

    return dados;
}

// --------------------------------------------------------------- produtos

async function buscar_produtos(queryParams) {
    const params = queryParams instanceof URLSearchParams
        ? queryParams
        : new URLSearchParams(queryParams || {});

    const queryString = params.toString();
    const rota = "/produto" + (queryString ? "?" + queryString : "");

    return requisicao(rota);
}

function url_imagem_produto(produto) {
    return LINK_API + "/produto/" + encodeURIComponent(produto.id) + "/imagem";
}

// --------------------------------------------------------------- clientes

function login_cliente(email, senha) {
    return requisicao("/login", {
        metodo: "POST",
        corpo: { email, senha }
    });
}

function cadastrar_cliente(dados) {
    return requisicao("/cliente", {
        metodo: "POST",
        corpo: dados
    });
}

function buscar_perfil() {
    return requisicao("/cliente/perfil", { autenticado: true });
}

// --------------------------------------------------------------- compras

function finalizar_compra(itens) {
    return requisicao("/compra", {
        metodo: "POST",
        autenticado: true,
        corpo: { itens }
    });
}
