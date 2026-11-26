const fs = require("fs")
const path = require("path")

// Paletas por categoria: [fundo claro, fundo escuro, cor do texto]
const PALETAS = {
    rosto: ["#fce4ec", "#f8bbd0", "#8e1b52"],
    olhos: ["#ede7f6", "#c5b3e6", "#4a2c82"],
    labios: ["#ffebee", "#ffc1c8", "#a3152f"],
    acessorios: ["#fff3e0", "#ffd59e", "#9a4a00"],
    cuidados: ["#e8f5e9", "#b7dfba", "#1f5c2a"],
    kits: ["#e0f7fa", "#a9dfe6", "#00646e"],
    padrao: ["#fff0f5", "#f3c6d8", "#8e1b52"]
}

function normalizarCategoria(categoria) {
    return String(categoria || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
}

function escaparXml(valor) {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;")
}

// Divide o nome do produto em linhas para caber na imagem
function quebrarTexto(texto, maxCaracteres = 20, maxLinhas = 3) {
    const palavras = String(texto || "").trim().split(/\s+/).filter(Boolean)
    const linhas = []
    let linhaAtual = ""

    for (const palavra of palavras) {
        const tentativa = linhaAtual ? linhaAtual + " " + palavra : palavra

        if (tentativa.length > maxCaracteres && linhaAtual) {
            linhas.push(linhaAtual)
            linhaAtual = palavra
        } else {
            linhaAtual = tentativa
        }
    }

    if (linhaAtual) {
        linhas.push(linhaAtual)
    }

    if (linhas.length > maxLinhas) {
        const restante = linhas.slice(maxLinhas - 1).join(" ")
        linhas.length = maxLinhas - 1
        linhas.push(restante.slice(0, maxCaracteres - 1).trimEnd() + "…")
    }

    return linhas.length > 0 ? linhas : ["Produto"]
}

function gerarSvgProduto(produto) {
    const categoria = String(produto.categoria || "Produto")
    const paleta = PALETAS[normalizarCategoria(categoria)] || PALETAS.padrao
    const [fundoClaro, fundoEscuro, corTexto] = paleta
    const linhas = quebrarTexto(produto.nome)
    const tamanhoFonte = linhas.length <= 2 ? 40 : 34
    const alturaLinha = linhas.length <= 2 ? 50 : 44
    const inicioY = 225 - ((linhas.length - 1) * alturaLinha) / 2

    const linhasSvg = linhas.map((linha, indice) => {
        const y = inicioY + indice * alturaLinha
        return `<text x="300" y="${y}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${tamanhoFonte}" font-weight="bold" fill="${corTexto}">${escaparXml(linha)}</text>`
    }).join("\n            ")

    const larguraEtiqueta = Math.max(110, categoria.length * 12 + 36)

    return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450" role="img" aria-label="${escaparXml(produto.nome)}">
            <defs>
                <linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stop-color="${fundoClaro}"/>
                    <stop offset="1" stop-color="${fundoEscuro}"/>
                </linearGradient>
            </defs>
            <rect width="600" height="450" fill="url(#fundo)"/>
            <circle cx="535" cy="55" r="120" fill="#ffffff" opacity="0.35"/>
            <circle cx="55" cy="415" r="140" fill="#ffffff" opacity="0.28"/>
            <circle cx="300" cy="225" r="165" fill="#ffffff" opacity="0.18"/>
            <g opacity="0.20" fill="none" stroke="${corTexto}" stroke-width="3">
                <circle cx="300" cy="225" r="190"/>
                <circle cx="300" cy="225" r="205"/>
            </g>
            <rect x="40" y="34" width="${larguraEtiqueta}" height="32" rx="16" fill="${corTexto}" opacity="0.14"/>
            <text x="56" y="56" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" letter-spacing="2" fill="${corTexto}">${escaparXml(categoria.toUpperCase())}</text>
            ${linhasSvg}
            <text x="300" y="410" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="14" fill="${corTexto}" opacity="0.65">Imagem ilustrativa</text>
        </svg>`
}

// Se existir uma foto real em site/<caminho_img>, envia o arquivo.
// Caso contrário, gera uma imagem SVG com o nome do produto.
function enviarImagemProduto(res, produto) {
    const pastaSite = path.join(__dirname, "site")
    const relativo = String(produto.caminho_img || "").replace(/^\/+/, "")

    if (relativo) {
        const caminho = path.resolve(pastaSite, relativo)

        if (caminho.startsWith(pastaSite + path.sep) && fs.existsSync(caminho)) {
            res.set("Cache-Control", "public, max-age=86400")
            return res.sendFile(caminho)
        }
    }

    res.set("Cache-Control", "public, max-age=3600")
    return res.type("image/svg+xml").send(gerarSvgProduto(produto))
}

module.exports = { enviarImagemProduto, gerarSvgProduto }
