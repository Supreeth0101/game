require("dotenv").config();

const path = require("node:path");
const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

const app = express();
const port = Number(process.env.PORT || 8000);
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Add it to your local .env file.");
}
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters long.");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));
app.use(
  session({
    store: new PgSession({ pool, tableName: "user_sessions", createTableIfMissing: true }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

app.get("/", (_request, response) => response.sendFile(path.join(__dirname, "index.html")));
app.get("/styles.css", (_request, response) => response.sendFile(path.join(__dirname, "styles.css")));
app.get("/script.js", (_request, response) => response.sendFile(path.join(__dirname, "script.js")));

function cleanEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validCredentials(email, password) {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
}

function regenerateSession(request) {
  return new Promise((resolve, reject) => {
    request.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(request) {
  return new Promise((resolve, reject) => {
    request.session.save((error) => (error ? reject(error) : resolve()));
  });
}

app.post("/api/auth/register", async (request, response) => {
  const email = cleanEmail(request.body?.email);
  const password = request.body?.password;
  if (!validCredentials(email, password)) {
    return response.status(400).json({ error: "Enter a valid email and a password of 8–72 bytes." });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [email, passwordHash],
    );
    await regenerateSession(request);
    request.session.user = result.rows[0];
    await saveSession(request);
    return response.status(201).json({ user: result.rows[0] });
  } catch (error) {
    if (error.code === "23505") {
      return response.status(409).json({ error: "An account with that email already exists. Sign in instead." });
    }
    console.error("Account registration failed:", error.message);
    return response.status(500).json({ error: "Could not create your account. Please try again." });
  }
});

app.post("/api/auth/login", async (request, response) => {
  const email = cleanEmail(request.body?.email);
  const password = request.body?.password;
  if (typeof password !== "string" || !email) {
    return response.status(400).json({ error: "Enter your email and password." });
  }

  try {
    const result = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1", [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return response.status(401).json({ error: "Email or password is incorrect." });
    }
    await regenerateSession(request);
    request.session.user = { id: user.id, email: user.email };
    await saveSession(request);
    return response.json({ user: request.session.user });
  } catch (error) {
    console.error("Sign-in failed:", error.message);
    return response.status(500).json({ error: "Could not sign in. Please try again." });
  }
});

app.get("/api/me", (request, response) => {
  response.json({ user: request.session.user || null });
});

app.post("/api/auth/logout", (request, response) => {
  request.session.destroy((error) => {
    if (error) return response.status(500).json({ error: "Could not sign out." });
    response.clearCookie("connect.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
    });
    return response.status(204).end();
  });
});

async function start() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  app.listen(port, "127.0.0.1", () => {
    console.log(`Learning app running at http://127.0.0.1:${port}`);
  });
}

start().catch((error) => {
  console.error("Could not start the app. Check DATABASE_URL and database access.", error.message);
  process.exit(1);
});
