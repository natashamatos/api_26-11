// Funções compartilhadas por todas as páginas do site

function formatar_moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// Necessário possuir o TOAST do Bootstrap no HTML para funcionar!
function mostrarToast(mensagem, bgClass = "bg-success") {
    const toastEl = document.getElementById("liveToast");
    const toastMessage = document.getElementById("toast-message");

    // Se o Bootstrap ou o toast não estiverem na página, usa um alert simples
    if (!toastEl || !toastMessage || !window.bootstrap) {
        alert(mensagem);
        return;
    }

    toastMessage.textContent = mensagem;

    // Remove classes de cor antigas
    toastEl.classList.remove("bg-success", "bg-danger", "bg-warning", "bg-info");
    toastEl.classList.add(bgClass);

    bootstrap.Toast.getOrCreateInstance(toastEl).show();
}

function atualizar_contador_carrinho() {
    const badge = document.getElementById("cart-count");

    if (!badge) {
        return;
    }

    const total = typeof Carrinho !== "undefined" ? Carrinho.total_itens() : 0;

    badge.textContent = total;
    badge.style.display = total > 0 ? "inline-block" : "none";
}

function atualizar_navbar() {
    const nome = typeof obter_nome_cliente === "function" ? obter_nome_cliente() : null;
    const logado = typeof esta_logado === "function" ? esta_logado() : false;

    const nav_login = document.getElementById("nav-login");
    const btn_user_info = document.getElementById("user-info");

    if (nav_login) {
        nav_login.style.display = logado ? "none" : "inline";
    }

    if (btn_user_info) {
        if (logado) {
            btn_user_info.style.display = "inline";
            btn_user_info.innerText = "Olá, " + nome.split(" ")[0];
        } else {
            btn_user_info.style.display = "none";
        }
    }
}

function ir_para_login(destino) {
    const pagina = destino || window.location.pathname.split("/").pop() || "index.html";
    window.location.href = "login.html?next=" + encodeURIComponent(pagina);
}

function logout() {
    if (typeof limpar_sessao === "function") {
        limpar_sessao();
    } else {
        localStorage.removeItem("nome_cliente");
        localStorage.removeItem("token");
    }

    window.location.href = "login.html";
}

window.addEventListener("DOMContentLoaded", () => {
    atualizar_navbar();
    atualizar_contador_carrinho();
});

window.addEventListener("carrinho:atualizado", atualizar_contador_carrinho);
