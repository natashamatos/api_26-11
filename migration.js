// Cria o banco e as tabelas e insere os dados iniciais.
// Pode ser executado várias vezes sem apagar os dados existentes.
// Para recriar as tabelas do zero: node migration.js --reset

const dotenv = require("dotenv")
dotenv.config()

const mysql = require("mysql2/promise")

const db = require("./db")

const NOME_BANCO = process.env.DB_DATABASE
const RESETAR = process.argv.includes("--reset")

if (!NOME_BANCO || !/^[A-Za-z0-9_]+$/.test(NOME_BANCO)) {
    console.error("DB_DATABASE inválido. Use apenas letras, números e _ no nome do banco.")
    process.exit(1)
}

const ESTRUTURA_CLIENTE = `
    CREATE TABLE IF NOT EXISTS cliente (
        id int(11) NOT NULL AUTO_INCREMENT,
        nome varchar(100) NOT NULL,
        cpf char(14) NOT NULL,
        celular varchar(20) NOT NULL,
        email varchar(100) NOT NULL,
        senha varchar(512) NOT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY cpf (cpf),
        UNIQUE KEY email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`

// Senha de todos os clientes de exemplo: 123456
const DADOS_CLIENTE = `
    INSERT IGNORE INTO cliente
        (id, nome, cpf, celular, email, senha)
    VALUES
    (11, 'Natasha Matos', '712.669.552-93', '(42)99820-7398', 'natashaquero0508@gmail.com', '$2b$10$rKBFM.pTQPuhMHNlA/PyDuEKOCApqWBJSW3PbPylu9tE5uO0dtT9q'),
    (13, 'Natasha Matos', '555.666.777.88', '(42)99829-2234', 'natashaa@gmail.com', '$2b$10$xcL527GxdPh6jPNvvF2W9ecbTr0YVWshZvf3GihiEGEyaSM3m1IlW'),
    (14, 'Nat Mat', '111.222.333.44', '(77)15987-2234', 'nata@gmail.com', '$2b$10$qxyEngSdndH1V4LdtWdePuAypISSBuG0enm.ZYwcQdyNFXbS5L3Qu'),
    (15, 'alexa quero', '125.325.785.98', '(55)45698-4587', 'alex@gmail.com', '$2b$10$JDFpLip3ruzVfX0zG4X5geIQc.EQODSgt21.I8rAWrsUak0jHpgrW'),
    (19, 'Natasha Matos', '555.666.777.98', '(42)99829-2234', 'natash@gmail.com', '$2b$10$yD73ijdDSYkFBExBwc7.NO6aQAXjEiJjqq5Wupdjq57gGaTH/Q2CS'),
    (20, 'Alexandra Quero', '555.666.722.33', '(42)99829-9876', 'alexandra@gmail.com', '$2b$10$WX6myBV4F2Xd0GRv2TNtvemAdNUIrlycZthbqZWFuu.9t/6RW.vhK'),
    (21, 'wesley souza', '16281718984', '42988157961', 'antoniowesley@gmail.com', '$2b$10$4f3f6wjoSk8JYshdwI..tO4ovUqYTyC6K2tDAox3O2j0JJOPKdJAK');
`

const ESTRUTURA_PRODUTO = `
    CREATE TABLE IF NOT EXISTS produto (
        id int(11) NOT NULL AUTO_INCREMENT,
        nome varchar(200) NOT NULL,
        descricao text NOT NULL,
        categoria varchar(50) NOT NULL,
        preco decimal(10,2) NOT NULL,
        caminho_img varchar(100),
        quantidade_img int(11) NOT NULL,
        PRIMARY KEY (id)
    ) ENGINE=InnoDB AUTO_INCREMENT=50 DEFAULT CHARSET=utf8mb4;
`

const ESTRUTURA_PEDIDO = `
    CREATE TABLE IF NOT EXISTS pedido (
        id int(11) NOT NULL AUTO_INCREMENT,
        cliente_id int(11) NOT NULL,
        total decimal(10,2) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'pago',
        criado_em timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_pedido_cliente (cliente_id),
        CONSTRAINT fk_pedido_cliente FOREIGN KEY (cliente_id)
            REFERENCES cliente (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`

const ESTRUTURA_PEDIDO_ITEM = `
    CREATE TABLE IF NOT EXISTS pedido_item (
        id int(11) NOT NULL AUTO_INCREMENT,
        pedido_id int(11) NOT NULL,
        produto_id int(11) NOT NULL,
        quantidade int(11) NOT NULL,
        preco_unitario decimal(10,2) NOT NULL,
        PRIMARY KEY (id),
        KEY idx_item_pedido (pedido_id),
        KEY idx_item_produto (produto_id),
        CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id)
            REFERENCES pedido (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`

const DADOS_PRODUTO = `
    INSERT IGNORE INTO produto
        (id, nome, descricao, categoria, preco, caminho_img, quantidade_img)
    VALUES
    (1,  'Base Líquida Matte',                  'Base de alta cobertura com acabamento matte e longa duração.',                        'Rosto',      59.90, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc0?w=600&h=450&fit=crop', 12),
    (2,  'Base Líquida Glow',                   'Base leve com acabamento luminoso para uma pele radiante.',                          'Rosto',      64.90, 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=450&fit=crop', 10),
    (3,  'Corretivo Líquido Alta Cobertura',    'Corretivo cremoso para disfarçar olheiras e pequenas imperfeições.',                  'Rosto',      39.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop', 15),
    (4,  'Pó Compacto Matte',                   'Pó compacto para controlar o brilho e selar a maquiagem.',                            'Rosto',      34.90, 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=600&h=450&fit=crop', 14),
    (5,  'Pó Translúcido Solto',                'Pó ultrafino para selar a maquiagem sem adicionar cor.',                              'Rosto',      42.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop', 9),
    (6,  'Blush Compacto Rosé',                 'Blush com textura macia e cor natural para as maçãs do rosto.',                       'Rosto',      32.90, 'https://upload.wikimedia.org/wikipedia/commons/0/04/Est%C3%A9e_Lauder_blush.PNG', 11),
    (7,  'Blush Líquido Coral',                 'Blush líquido de fácil aplicação e acabamento natural.',                              'Rosto',      36.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 8),
    (8,  'Contorno em Bastão',                  'Contorno cremoso em bastão para definir e esculpir o rosto.',                         'Rosto',      44.90, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc0?w=600&h=450&fit=crop&sat=-20', 7),
    (9,  'Paleta de Contorno e Iluminador',     'Paleta com tons para contornar, iluminar e dar acabamento à pele.',                   'Rosto',      69.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop&sat=10', 6),
    (10, 'Iluminador Compacto Champagne',       'Iluminador com brilho delicado para realçar os pontos altos do rosto.',               'Rosto',      39.90, 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=450&fit=crop&sat=15', 10),
    (11, 'Primer Facial Blur',                  'Primer que ajuda a suavizar a aparência dos poros antes da maquiagem.',               'Rosto',      49.90, 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=600&h=450&fit=crop&sat=-10', 9),
    (12, 'Fixador de Maquiagem',                'Bruma fixadora para ajudar a manter a maquiagem por mais tempo.',                     'Rosto',      45.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop&sat=-5', 12),
    (13, 'Paleta de Sombras Nude',              'Paleta com tons neutros matte e cintilantes para diversas ocasiões.',                 'Olhos',      74.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop', 8),
    (14, 'Paleta de Sombras Colorida',          'Paleta com cores vibrantes e variadas para criar looks criativos.',                   'Olhos',      79.90, 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=600&h=450&fit=crop&sat=30', 5),
    (15, 'Máscara de Cílios Volume',            'Máscara para cílios que proporciona volume e definição.',                             'Olhos',      37.90, 'https://images.unsplash.com/photo-1709477542149-f4e0e21d590b?w=600&h=450&fit=crop', 15),
    (16, 'Máscara de Cílios à Prova d’Água',    'Máscara resistente à água para cílios definidos por mais tempo.',                     'Olhos',      42.90, 'https://images.unsplash.com/photo-1709477542149-f4e0e21d590b?w=600&h=450&fit=crop&sat=-15', 10),
    (17, 'Delineador Líquido Preto',            'Delineador de ponta fina para traços precisos e acabamento intenso.',                 'Olhos',      29.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 13),
    (18, 'Lápis de Olho Preto',                 'Lápis macio para delinear a linha dos cílios ou a linha d’água.',                     'Olhos',      19.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop', 18),
    (19, 'Lápis para Sobrancelha',              'Lápis para preencher e definir as sobrancelhas com aparência natural.',               'Olhos',      24.90, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc0?w=600&h=450&fit=crop', 12),
    (20, 'Gel Incolor para Sobrancelhas',       'Gel transparente para pentear e manter as sobrancelhas alinhadas.',                   'Olhos',      27.90, 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=450&fit=crop', 11),
    (21, 'Quarteto de Sombras Marrom',          'Quarteto compacto de sombras em tons marrons versáteis.',                             'Olhos',      39.90, 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=600&h=450&fit=crop', 8),
    (22, 'Glitter para Maquiagem Dourado',      'Glitter cosmético dourado para criar pontos de brilho na maquiagem.',                 'Olhos',      22.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop&sat=40', 7),
    (23, 'Cílios Postiços Naturais',            'Cílios postiços leves para realçar o olhar com efeito natural.',                      'Olhos',      26.90, 'https://images.unsplash.com/photo-1709477542149-f4e0e21d590b?w=600&h=450&fit=crop', 10),
    (24, 'Cola para Cílios Transparente',       'Cola transparente para aplicação de cílios postiços.',                                'Olhos',      18.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 14),
    (25, 'Batom Matte Vermelho',                'Batom matte com cor intensa e aplicação confortável.',                                'Lábios',     34.90, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&h=450&fit=crop', 12),
    (26, 'Batom Cremoso Nude',                  'Batom cremoso em tom nude para usar no dia a dia.',                                   'Lábios',     32.90, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&h=450&fit=crop&sat=-30', 10),
    (27, 'Gloss Labial Transparente',           'Gloss transparente para dar brilho aos lábios sozinho ou sobre o batom.',             'Lábios',     24.90, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&h=450&fit=crop&sat=10', 16),
    (28, 'Gloss Labial Rosé',                   'Gloss rosé com brilho delicado e textura confortável.',                               'Lábios',     26.90, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&h=450&fit=crop&sat=20', 13),
    (29, 'Lápis Labial Nude',                   'Lápis para contornar os lábios e ajudar a definir o batom.',                          'Lábios',     19.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop', 11),
    (30, 'Lip Tint Cereja',                     'Tint labial de cor cereja com acabamento leve e natural.',                            'Lábios',     29.90, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&h=450&fit=crop&sat=50', 9),
    (31, 'Balm Labial Hidratante',              'Balm para hidratar e proteger os lábios no dia a dia.',                               'Lábios',     17.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 18),
    (32, 'Paleta de Batons',                    'Paleta compacta com diferentes tons para os lábios.',                                 'Lábios',     54.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop', 6),
    (33, 'Esponja para Maquiagem',              'Esponja macia para aplicar base, corretivo e outros produtos cremosos.',              'Acessórios', 16.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 20),
    (34, 'Kit com 5 Pincéis para Rosto',        'Kit de pincéis para aplicar base, pó, blush, contorno e iluminador.',                 'Acessórios', 59.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop&sat=-10', 8),
    (35, 'Kit com 8 Pincéis para Olhos',        'Pincéis para aplicar e esfumar sombras com precisão.',                                'Acessórios', 49.90, 'https://images.unsplash.com/photo-1709477542149-f4e0e21d590b?w=600&h=450&fit=crop', 9),
    (36, 'Pincel para Base',                    'Pincel de cerdas macias para aplicação uniforme de base.',                            'Acessórios', 29.90, 'https://images.unsplash.com/photo-1515688594390-b649af70d282?w=600&h=450&fit=crop', 10),
    (37, 'Pincel para Blush',                   'Pincel macio para aplicar blush e produtos em pó.',                                   'Acessórios', 24.90, 'https://images.unsplash.com/photo-1759695408177-f552293d5afd?w=600&h=450&fit=crop', 12),
    (38, 'Curvador de Cílios',                  'Acessório para curvar os cílios antes da aplicação da máscara.',                      'Acessórios', 22.90, 'https://images.unsplash.com/photo-1709477542149-f4e0e21d590b?w=600&h=450&fit=crop', 7),
    (39, 'Apontador Duplo de Maquiagem',        'Apontador com dois tamanhos para lápis de maquiagem.',                                'Acessórios', 12.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop', 15),
    (40, 'Necessaire de Maquiagem',             'Necessaire compacta para guardar e transportar produtos de maquiagem.',               'Acessórios', 39.90, 'https://images.unsplash.com/photo-1571332298064-10f36c6232c9?w=600&h=450&fit=crop&sat=5', 8),
    (41, 'Espelho de Bolsa',                    'Espelho compacto para levar na bolsa e retocar a maquiagem.',                         'Acessórios', 14.90, 'https://images.unsplash.com/photo-1759695408177-f552293d5afd?w=600&h=450&fit=crop', 13),
    (42, 'Demaquilante Bifásico',               'Demaquilante para remover maquiagem, inclusive produtos resistentes à água.',         'Cuidados',   32.90, 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=600&h=450&fit=crop', 10),
    (43, 'Água Micelar',                        'Água micelar para ajudar a limpar e remover resíduos da pele.',                       'Cuidados',   27.90, 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&h=450&fit=crop', 12),
    (44, 'Lenços Demaquilantes',                'Lenços práticos para remover maquiagem e limpar a pele.',                             'Cuidados',   19.90, 'https://images.unsplash.com/photo-1570194065650-d99fb4b38b17?w=600&h=450&fit=crop', 14),
    (45, 'Hidratante Facial Pré-Maquiagem',     'Hidratante facial leve para preparar a pele antes da maquiagem.',                     'Cuidados',   39.90, 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=600&h=450&fit=crop', 9),
    (46, 'Protetor Solar Facial com Cor',       'Protetor facial com cor para usar sozinho ou como base leve.',                        'Cuidados',   54.90, 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&h=450&fit=crop&sat=10', 7),
    (47, 'Sérum Facial Iluminador',             'Sérum facial leve para complementar a rotina de cuidados com a pele.',                'Cuidados',   49.90, 'https://images.unsplash.com/photo-1620916568373-0b4e3e0f5c0e?w=600&h=450&fit=crop', 6),
    (48, 'Lenço Removedor de Oleosidade',       'Lenços para remover o excesso de oleosidade sem retirar a maquiagem.',                'Cuidados',   15.90, 'https://images.unsplash.com/photo-1570194065650-d99fb4b38b17?w=600&h=450&fit=crop', 11),
    (49, 'Kit Maquiagem para Iniciantes',       'Kit com itens básicos para criar uma maquiagem completa.',                            'Kits',       99.90, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&h=450&fit=crop', 5);

`

async function garantirBanco() {
    const conexao = await mysql.createConnection({
        host: process.env.DB_HOST || "127.0.0.1",
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || ""
    })

    try {
        console.log("Garantindo banco '" + NOME_BANCO + "'...")
        await conexao.query(
            "CREATE DATABASE IF NOT EXISTS `" + NOME_BANCO + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci"
        )
    } finally {
        await conexao.end()
    }
}

async function criarTabelas() {
    const connection = await db.pool.getConnection()

    try {
        if (RESETAR) {
            console.log("--reset: apagando tabelas existentes...")
            await connection.query("DROP TABLE IF EXISTS pedido_item")
            await connection.query("DROP TABLE IF EXISTS pedido")
            await connection.query("DROP TABLE IF EXISTS produto")
            await connection.query("DROP TABLE IF EXISTS cliente")
        }

        console.log("Criando tabela 'cliente'...")
        await connection.query(ESTRUTURA_CLIENTE)
        // Garante que bancos criados pela versão antiga aceitem o celular com espaço
        await connection.query("ALTER TABLE cliente MODIFY celular varchar(20) NOT NULL")
        await connection.query(DADOS_CLIENTE)

        console.log("Criando tabela 'produto'...")
        await connection.query(ESTRUTURA_PRODUTO)
        await connection.query(DADOS_PRODUTO)

        console.log("Criando tabelas de pedidos...")
        await connection.query(ESTRUTURA_PEDIDO)
        await connection.query(ESTRUTURA_PEDIDO_ITEM)

        console.log("Migration executada com sucesso!")
    } finally {
        connection.release()
    }
}

async function main() {
    try {
        await garantirBanco()
        await criarTabelas()
    } catch (error) {
        console.error("Erro na migration:", error.message)
        process.exitCode = 1
    } finally {
        await db.pool.end()
    }
}

main()
