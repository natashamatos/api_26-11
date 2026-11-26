const perfilNome = document.getElementById("perfil-nome");
const perfilEmail = document.getElementById("perfil-email");
const perfilCpf = document.getElementById("perfil-cpf");
const perfilCelular = document.getElementById("perfil-celular");
const perfilEmailDado = document.getElementById("perfil-email-dado");
const perfilId = document.getElementById("perfil-id");
const perfilAvatar = document.getElementById("perfil-avatar");

function inicial_do_nome(nome) {
    const primeira = String(nome || "").trim().charAt(0);
    return primeira ? primeira.toUpperCase() : "?";
}

function preencher_perfil(perfil) {
    if (perfilNome) perfilNome.textContent = perfil.nome || "Cliente";
    if (perfilEmail) perfilEmail.textContent = perfil.email || "";
    if (perfilCpf) perfilCpf.textContent = perfil.cpf || "—";
    if (perfilCelular) perfilCelular.textContent = perfil.celular || "—";
    if (perfilEmailDado) perfilEmailDado.textContent = perfil.email || "—";
    if (perfilId) perfilId.textContent = "#" + perfil.id;
    if (perfilAvatar) perfilAvatar.textContent = inicial_do_nome(perfil.nome);
}

async function carregar_perfil() {
    if (!esta_logado()) {
        ir_para_login("perfil.html");
        return;
    }

    try {
        const perfil = await buscar_perfil();
        preencher_perfil(perfil);
    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            limpar_sessao();
            mostrarToast("Sua sessão expirou. Entre novamente.", "bg-danger");
            setTimeout(() => ir_para_login("perfil.html"), 1200);
            return;
        }

        if (perfilNome) perfilNome.textContent = "Não foi possível carregar";
        mostrarToast("❌ " + error.message, "bg-danger");
    }
}

carregar_perfil();
