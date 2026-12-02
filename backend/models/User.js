const db = require("../config/db");

async function findByEmail(email) {
  const [rows] = await db.execute(
    "SELECT user_id, full_name, email, password_hash, role, account_status FROM users WHERE email = ?",
    [email]
  );
  return rows[0] || null;
}

async function createUser({ full_name, email, mobile, password_hash }) {
  const [result] = await db.execute(
    "INSERT INTO users (full_name, email, mobile, password_hash, role) VALUES (?, ?, ?, ?, 'VOTER')",
    [full_name, email, mobile || null, password_hash]
  );
  return result.insertId;
}

module.exports = { findByEmail, createUser };
