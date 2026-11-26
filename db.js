// npm i mysql2
const mysql = require("mysql2/promise")
require("dotenv").config()

if (!process.env.DB_DATABASE) {
   console.error("DB_DATABASE não definido. Crie um arquivo .env (veja dotenv.txt).")
   process.exit(1)
}

const pool = mysql.createPool({
   host: process.env.DB_HOST || "127.0.0.1",
   port: Number(process.env.DB_PORT) || 3306,
   user: process.env.DB_USER || "root",
   password: process.env.DB_PASSWORD || "",
   database: process.env.DB_DATABASE,
   charset: "utf8mb4",
   waitForConnections: true,
   connectionLimit: 10,
   queueLimit: 0
})

module.exports = Object.freeze({
   pool: pool
})
