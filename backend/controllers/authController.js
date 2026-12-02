const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function register(req, res) {
  try {
    const { full_name, email, mobile, password } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ message: "Full name, email, and password are required" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (await User.findByEmail(normalizedEmail)) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const userId = await User.createUser({
      full_name: String(full_name).trim(),
      email: normalizedEmail,
      mobile: mobile ? String(mobile).trim() : null,
      password_hash
    });
    res.status(201).json({ message: "Registration successful", user_id: userId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Email or mobile is already registered" });
    console.error(error);
    res.status(500).json({ message: "Could not register user" });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findByEmail(String(email).trim().toLowerCase());
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (user.account_status !== "ACTIVE") return res.status(403).json({ message: "This account is not active" });
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes("replace_this")) {
      return res.status(500).json({ message: "Set a secure JWT_SECRET in backend/.env before logging in" });
    }

    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );
    res.json({
      message: "Login successful",
      token,
      user: { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not log in" });
  }
}

module.exports = { register, login };
