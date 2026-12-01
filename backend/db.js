// =====================================================================
// db.js - the connection to the MySQL database, shared by every route.
//
// It is a "pool": a few ready-made connections that are reused, so each request
// doesn't have to open a new one (like a connection pool in Java/JDBC).
//
// Needs: the DB_... settings from .env. server.js loads .env before this file runs.
// Use:   const db = require("../db");
//        const [rows] = await db.query("SELECT ... WHERE id = ?", [id]);
// =====================================================================

const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;