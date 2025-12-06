// src/server.js
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session";
import passport from "./google-auth.js";
import { verifyAuth, loadTokens } from "./oauth.js";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;

// Basic middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session (required by passport)
app.use(session({
  secret: process.env.SESSION_SECRET || "dev-session-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 day
}));

app.use(passport.initialize());
app.use(passport.session());

// Serve UI static files from project-root/ui
app.use("/ui", express.static(path.join(__dirname, "..", "ui")));

/**
 * --- Google OAuth routes ---
 */
// start OAuth flow
app.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

// callback
app.get("/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/ui/index.html?error=auth" }),
  (req, res) => {
    // req.user.internalToken is set by google-auth.js
    const token = (req.user && req.user.internalToken) ? req.user.internalToken : null;
    if (!token) {
      return res.redirect("/ui/index.html?error=token");
    }
    // Redirect to UI with token (demo convenience)
    return res.redirect(`/ui/index.html?token=${token}`);
  }
);

// logout helper
app.get("/auth/logout", (req, res) => {
  try {
    req.logout?.();
  } catch (e) { /* ignore */ }
  res.redirect("/ui/index.html");
});

/**
 * Example token-protected endpoint: /mcp/call
 * The UI will POST { tool: <name>, params: {...} } with Authorization header.
 *
 * This example contains a simple employee tool dispatcher that uses a
 * JSON file at data/employees.json. Replace with your real tool execution.
 */
const DATA_DIR = path.join(__dirname, "..", "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const EMP_FILE = path.join(DATA_DIR, "employees.json");

// helper load/save employees (simple JSON store)
function loadEmployees() {
  try {
    if (!fs.existsSync(EMP_FILE)) return [];
    const raw = fs.readFileSync(EMP_FILE, "utf8");
    const obj = JSON.parse(raw || "[]");
    return Array.isArray(obj) ? obj : [];
  } catch (err) {
    console.error("loadEmployees error:", err);
    return [];
  }
}
function saveEmployees(list) {
  try {
    fs.writeFileSync(EMP_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch (err) {
    console.error("saveEmployees error:", err);
  }
}

// Example list/create/delete handlers
app.post("/mcp/call", (req, res) => {
  const tokenEntry = verifyAuth(req);
  if (!tokenEntry) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const body = req.body || {};
  const tool = body.tool || "";
  const params = body.params || {};

  try {
    if (tool === "employee_list") {
      const employees = loadEmployees();
      return res.json({ employees });
    }

    if (tool === "employee_create") {
      const employees = loadEmployees();
      const id = Date.now().toString(); // simple id
      const entry = {
        id,
        name: params.name || "Unnamed",
        department: params.department || "",
        role: params.role || "",
        email: params.email || "",
        created_at: Date.now()
      };
      employees.push(entry);
      saveEmployees(employees);
      return res.json({ ok: true, employee: entry });
    }

    if (tool === "employee_delete") {
      const employees = loadEmployees();
      const id = params.id;
      const filtered = employees.filter(e => e.id !== id);
      saveEmployees(filtered);
      return res.json({ ok: true });
    }

    // default - unknown tool
    return res.status(400).json({ error: "unknown_tool", tool });
  } catch (err) {
    console.error("mcp/call error:", err);
    return res.status(500).json({ error: "server_error", message: String(err) });
  }
});

/**
 * Basic health + root
 */
app.get("/", (req, res) => {
  res.send(`MCP server running. Visit /ui/index.html`);
});

app.listen(PORT, () => {
  console.log(`Server started at http://127.0.0.1:${PORT}`);
});