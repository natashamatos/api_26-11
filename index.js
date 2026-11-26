// npm init
// npm i dotenv express mysql2 bcrypt jsonwebtoken cors

const path = require("path")
const dotenv = require("dotenv")
dotenv.config()

const express = require("express")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const cors = require("cors")

const db = require("./db")
const { enviarImagemProduto } = require("./imagem")

const app = express()
const port = Number(process.env.API_PORT) || 3000
const SALT_ROUNDS = 10
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2h"

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET não definido. Crie um arquivo .env com a variável JWT_SECRET.")
    process.exit(1)
}

app.use(cors())
app.use(express.json())

// Serve o front-end que está na pasta "site"
app.use(express.static(path.join(__dirname, "site")))

// ---------------------------------------------------------------- utilidades

function texto(valor) {
    return typeof valor === "string" ? valor.trim() : ""
}

function validarEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// Valida e normaliza os dados de um cliente.
// No PUT a senha é opcional (quando não enviada, a senha atual é mantida).
function prepararCliente(body = {}, { senhaObrigatoria = true } = {}) {
    const dados = {
        nome: texto(body.nome),
        cpf: texto(body.cpf),
        celular: texto(body.celular),
        email: texto(body.email).toLowerCase(),
        senha: texto(body.senha)
    }

    const obrigatorios = ["nome", "cpf", "celular", "email"]
    if (senhaObrigatoria) obrigatorios.push("senha")

    const faltando = obrigatorios.filter((campo) => !dados[campo])
    if (faltando.length > 0) {
        return { erro: "Campos obrigatórios: " + faltando.join(", ") }
    }

    if (!validarEmail(dados.email)) {
        return { erro: "Email inválido" }
    }

    if (dados.senha && dados.senha.length < 6) {
        return { erro: "A senha deve ter pelo menos 6 caracteres" }
    }

    if (dados.nome.length > 100) {
        return { erro: "O nome deve ter no máximo 100 caracteres" }
    }

    return { dados }
}

function responderErro(res, error) {
    if (error.code === "ER_DUP_ENTRY") {
        const campo = error.message.includes("email") ? "email" : "CPF"
        return res.status(409).json({ erro: "Já existe um cliente com esse " + campo })
    }

    console.error(error)
    return res.status(500).json({ erro: "Erro interno do servidor" })
}

// Middleware de autenticação (Authorization: Bearer <token>)
function autenticar(req, res, next) {
    const authHeader = req.headers["authorization"]
    const token = authHeader && authHeader.split(" ")[1]

    if (!token) {
        return res.status(401).json({
            erro: "Token não enviado. Use o header Authorization: Bearer <token>"
        })
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, usuario) => {
        if (err) {
            return res.status(403).json({ erro: "Token inválido ou expirado" })
        }
        req.usuario = usuario
        next()
    })
}

// ------------------------------------------------------------------ clientes

// CADASTRAR CLIENTE
app.post("/cliente", async (req, res) => {
    try {
        const { erro, dados } = prepararCliente(req.body)
        if (erro) {
            return res.status(400).json({ erro })
        }

        const senhaCript = await bcrypt.hash(dados.senha, SALT_ROUNDS)

        const [resultado] = await db.pool.query(
            `INSERT INTO cliente (nome, cpf, celular, email, senha)
             VALUES (?, ?, ?, ?, ?)`,
            [dados.nome, dados.cpf, dados.celular, dados.email, senhaCript]
        )

        return res.status(201).json({
            msg: "Cliente cadastrado, ID = " + resultado.insertId
        })
    } catch (error) {
        return responderErro(res, error)
    }
})

// LOGIN
app.post("/login", async (req, res) => {
    try {
        const email = texto(req.body.email).toLowerCase()
        const senha = texto(req.body.senha)

        if (!email || !senha) {
            return res.status(400).json({ erro: "Informe email e senha" })
        }

        const [linhas] = await db.pool.query(
            "SELECT id, nome, email, senha FROM cliente WHERE email = ?",
            [email]
        )
        const cliente = linhas[0]

        if (!cliente) {
            return res.status(401).json({ msg: "Email ou senha inválidos!" })
        }

        const senhaValida = await bcrypt.compare(senha, cliente.senha)
        if (!senhaValida) {
            return res.status(401).json({ msg: "Email ou senha inválidos!" })
        }

        const token = jwt.sign(
            { id: cliente.id, email: cliente.email },
            process.env.JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        )

        return res.status(200).json({ nome: cliente.nome, token })
    } catch (error) {
        return responderErro(res, error)
    }
})

// CONSULTAR TODOS OS CLIENTES (sem devolver a senha)
app.get("/cliente", autenticar, async (req, res) => {
    try {
        const [clientes] = await db.pool.query(
            "SELECT id, nome, cpf, celular, email FROM cliente ORDER BY id"
        )
        return res.status(200).json(clientes)
    } catch (error) {
        return responderErro(res, error)
    }
})

// CONSULTAR O PRÓPRIO PERFIL
app.get("/cliente/perfil", autenticar, async (req, res) => {
    try {
        const [linhas] = await db.pool.query(
            "SELECT id, nome, cpf, celular, email FROM cliente WHERE id = ?",
            [req.usuario.id]
        )

        if (linhas.length === 0) {
            return res.status(404).json({ mensagem: "Cliente não encontrado" })
        }

        return res.status(200).json(linhas[0])
    } catch (error) {
        return responderErro(res, error)
    }
})

// ALTERAR CLIENTE
app.put("/cliente/:id", autenticar, async (req, res) => {
    try {
        const id = Number(req.params.id)

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ erro: "ID inválido" })
        }

        if (id !== req.usuario.id) {
            return res.status(403).json({ erro: "Você só pode alterar o seu próprio cadastro" })
        }

        const { erro, dados } = prepararCliente(req.body, { senhaObrigatoria: false })
        if (erro) {
            return res.status(400).json({ erro })
        }

        let sql = `UPDATE cliente
                   SET nome = ?, cpf = ?, celular = ?, email = ?`
        const params = [dados.nome, dados.cpf, dados.celular, dados.email]

        if (dados.senha) {
            sql += ", senha = ?"
            params.push(await bcrypt.hash(dados.senha, SALT_ROUNDS))
        }

        sql += " WHERE id = ?"
        params.push(id)

        const [resultado] = await db.pool.query(sql, params)

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ mensagem: "Cliente não encontrado" })
        }

        return res.status(200).json({ mensagem: "Cliente alterado com sucesso" })
    } catch (error) {
        return responderErro(res, error)
    }
})

// EXCLUIR CLIENTE
app.delete("/cliente/:id", autenticar, async (req, res) => {
    try {
        const id = Number(req.params.id)

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ erro: "ID inválido" })
        }

        if (id !== req.usuario.id) {
            return res.status(403).json({ erro: "Você só pode excluir o seu próprio cadastro" })
        }

        const [resultado] = await db.pool.query(
            "DELETE FROM cliente WHERE id = ?",
            [id]
        )

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ mensagem: "Cliente não encontrado" })
        }

        return res.status(200).json({ mensagem: "Cliente excluído com sucesso" })
    } catch (error) {
        return responderErro(res, error)
    }
})

// ------------------------------------------------------------------- compras

// FINALIZAR COMPRA (baixa o estoque e grava o pedido)
app.post("/compra", autenticar, async (req, res) => {
    const itensRecebidos = Array.isArray(req.body?.itens) ? req.body.itens : []

    if (itensRecebidos.length === 0) {
        return res.status(400).json({ erro: "O carrinho está vazio" })
    }

    // Junta itens repetidos e valida os dados
    const quantidades = new Map()

    for (const item of itensRecebidos) {
        const produtoId = Number(item?.id)
        const quantidade = Number(item?.quantidade)

        if (
            !Number.isInteger(produtoId) || produtoId < 1 ||
            !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 999
        ) {
            return res.status(400).json({ erro: "Itens da compra inválidos" })
        }

        quantidades.set(produtoId, (quantidades.get(produtoId) || 0) + quantidade)
    }

    const ids = [...quantidades.keys()]
    const marcadores = ids.map(() => "?").join(", ")
    const conexao = await db.pool.getConnection()

    try {
        await conexao.beginTransaction()

        // FOR UPDATE evita que duas compras simultâneas vendam o mesmo estoque
        const [produtos] = await conexao.query(
            `SELECT id, nome, preco, quantidade_img
             FROM produto
             WHERE id IN (${marcadores})
             FOR UPDATE`,
            ids
        )

        if (produtos.length !== ids.length) {
            await conexao.rollback()
            return res.status(404).json({ erro: "Um ou mais produtos não foram encontrados" })
        }

        let total = 0

        for (const produto of produtos) {
            const quantidade = quantidades.get(produto.id)

            if (quantidade > produto.quantidade_img) {
                await conexao.rollback()
                return res.status(409).json({
                    erro: `Estoque insuficiente para "${produto.nome}". Disponível: ${produto.quantidade_img}`
                })
            }

            total += Number(produto.preco) * quantidade
        }

        total = Math.round(total * 100) / 100

        const [pedido] = await conexao.query(
            "INSERT INTO pedido (cliente_id, total) VALUES (?, ?)",
            [req.usuario.id, total]
        )

        const itensPedido = []

        for (const produto of produtos) {
            const quantidade = quantidades.get(produto.id)
            const precoUnitario = Number(produto.preco)

            await conexao.query(
                `INSERT INTO pedido_item
                    (pedido_id, produto_id, quantidade, preco_unitario)
                 VALUES (?, ?, ?, ?)`,
                [pedido.insertId, produto.id, quantidade, precoUnitario]
            )

            await conexao.query(
                "UPDATE produto SET quantidade_img = quantidade_img - ? WHERE id = ?",
                [quantidade, produto.id]
            )

            itensPedido.push({
                id: produto.id,
                nome: produto.nome,
                quantidade,
                preco_unitario: precoUnitario,
                subtotal: Math.round(precoUnitario * quantidade * 100) / 100
            })
        }

        await conexao.commit()

        return res.status(201).json({
            msg: "Compra realizada com sucesso!",
            pedido_id: pedido.insertId,
            total,
            itens: itensPedido
        })
    } catch (error) {
        try {
            await conexao.rollback()
        } catch {
            // conexão já encerrada
        }
        return responderErro(res, error)
    } finally {
        conexao.release()
    }
})

// ------------------------------------------------------------------ produtos

// CONSULTAR PRODUTOS (busca, filtros, ordenação e paginação)
app.get("/produto", async (req, res) => {
    try {
        let sql = "SELECT *, quantidade_img AS estoque FROM produto WHERE 1=1"
        const params = []

        const busca = texto(req.query.busca)
        const categoria = texto(req.query.categoria)
        const ordenacao = texto(req.query.ordenacao).toLowerCase()
        const precoMin = texto(req.query.preco_min)
        const precoMax = texto(req.query.preco_max)
        const pagina = texto(req.query.pagina)

        if (busca) {
            sql += " AND nome LIKE ?"
            params.push("%" + busca + "%")
        }

        if (categoria) {
            sql += " AND categoria = ?"
            params.push(categoria)
        }

        if (precoMin !== "") {
            const valor = Number(precoMin)
            if (!Number.isFinite(valor) || valor < 0) {
                return res.status(400).json({ erro: "preco_min inválido" })
            }
            sql += " AND preco >= ?"
            params.push(valor)
        }

        if (precoMax !== "") {
            const valor = Number(precoMax)
            if (!Number.isFinite(valor) || valor < 0) {
                return res.status(400).json({ erro: "preco_max inválido" })
            }
            sql += " AND preco <= ?"
            params.push(valor)
        }

        if (["maior preco", "maior_preco", "desc"].includes(ordenacao)) {
            sql += " ORDER BY preco DESC, id ASC"
        } else if (["menor preco", "menor_preco", "asc"].includes(ordenacao)) {
            sql += " ORDER BY preco ASC, id ASC"
        } else {
            sql += " ORDER BY id ASC"
        }

        // Só pagina quando a requisição informa ?pagina=...
        if (pagina !== "") {
            const LIMITE = 10
            let paginaAtual = Number.parseInt(pagina, 10)

            if (!Number.isInteger(paginaAtual) || paginaAtual < 1) {
                paginaAtual = 1
            }

            const offset = (paginaAtual - 1) * LIMITE
            // LIMITE e offset já são números inteiros validados (sem risco de injeção)
            sql += ` LIMIT ${LIMITE} OFFSET ${offset}`
        }

        const [produtos] = await db.pool.query(sql, params)
        return res.status(200).json(produtos)
    } catch (error) {
        return responderErro(res, error)
    }
})

// IMAGEM DO PRODUTO (foto real em site/assets/img ou SVG gerado pelo servidor)
app.get("/produto/:id/imagem", async (req, res) => {
    try {
        const id = Number(req.params.id)

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ erro: "ID inválido" })
        }

        const [linhas] = await db.pool.query(
            "SELECT id, nome, categoria, caminho_img FROM produto WHERE id = ?",
            [id]
        )

        if (linhas.length === 0) {
            return res.status(404).json({ erro: "Produto não encontrado" })
        }

        return enviarImagemProduto(res, linhas[0])
    } catch (error) {
        return responderErro(res, error)
    }
})

// --------------------------------------------------------------------- 404

app.use((req, res) => {
    return res.status(404).json({ erro: "Rota não encontrada" })
})

// Erros não tratados nas rotas
app.use((error, req, res, next) => {
    console.error(error)
    return res.status(500).json({ erro: "Erro interno do servidor" })
})

app.listen(port, () => {
    console.log("API rodando em http://localhost:" + port)
})
