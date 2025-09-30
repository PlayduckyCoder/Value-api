import express from "express";
import sqlite3 from "sqlite3";

class ValueAPI {
  constructor() {
    this.db = new sqlite3.Database(":memory:");
    this.initDB();
  }

  initDB() {
    this.db.serialize(() => {
      this.db.run("CREATE TABLE IF NOT EXISTS values (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT)");
    });
  }

  handleResponse(data, format) {
    switch (format) {
      case "php":
        return this.toPHP(data);
      case "sqlite":
        this.saveToSQLite(data);
        return { success: true, stored: data };
      case "json":
      default:
        return { success: true, received: data };
    }
  }

  toPHP(data) {
    let phpArray = "array(";
    for (const [key, value] of Object.entries(data)) {
      phpArray += `'${key}' => '${value}', `;
    }
    phpArray = phpArray.slice(0, -2) + ")";
    return { php: phpArray };
  }

  saveToSQLite(data) {
    this.db.run("INSERT INTO values (data) VALUES (?)", [JSON.stringify(data)]);
  }

  getAllFromSQLite(callback) {
    this.db.all("SELECT * FROM values", [], (err, rows) => {
      if (err) {
        callback(err, null);
      } else {
        callback(null, rows.map(r => JSON.parse(r.data)));
      }
    });
  }
}

const app = express();
const PORT = process.env.PORT || 3000;
const valueAPI = new ValueAPI();

app.use(express.json());

app.post("/value", (req, res) => {
  const format = req.query.format || "json";
  res.json(valueAPI.handleResponse(req.body, format));
});

app.get("/value", (req, res) => {
  const format = req.query.format || "json";
  res.json(valueAPI.handleResponse(req.query, format));
});

app.get("/value/all", (req, res) => {
  const format = req.query.format || "sqlite";
  if (format !== "sqlite") {
    return res.json({ error: "Only available with format=sqlite" });
  }
  valueAPI.getAllFromSQLite((err, rows) => {
    if (err) return res.json({ error: err.message });
    res.json({ success: true, data: rows });
  });
});

app.get("/", (req, res) => {
  res.send(`
    <h1>Value API</h1>
    <p>Welcome! For usage instructions, visit <a href="/docs">/docs</a>.</p>
  `);
});

app.get("/docs", (req, res) => {
  res.send(`
    <html>
    <head>
      <title>Value API Documentation</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; line-height: 1.6; }
        h1 { color: #2c3e50; }
        code { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; }
        ul { margin-top: 10px; }
      </style>
    </head>
    <body>
      <h1>📘 Value API Documentation</h1>
      <p>The Value API echoes back values you send. It supports <b>JSON</b>, <b>PHP-style arrays</b>, and <b>SQLite storage</b>.</p>

      <h2>Endpoints</h2>
      <ul>
        <li><code>GET /value?key=value&format=json</code> → Returns JSON</li>
        <li><code>GET /value?key=value&format=php</code> → Returns PHP-style array</li>
        <li><code>GET /value?key=value&format=sqlite</code> → Stores in SQLite</li>
        <li><code>POST /value?format=...</code> with JSON body → Same behavior</li>
        <li><code>GET /value/all?format=sqlite</code> → Fetches all stored SQLite values</li>
      </ul>

      <h2>Examples</h2>
      <p><b>GET JSON:</b> <code>/value?name=alex&age=15&format=json</code></p>
      <p><b>GET PHP:</b> <code>/value?name=alex&age=15&format=php</code></p>
      <p><b>POST JSON:</b></p>
      <pre>
curl -X POST http://localhost:3000/value?format=json \\
  -H "Content-Type: application/json" \\
  -d '{"project": "value-api", "status": "working"}'
      </pre>

      <h2>Default Behavior</h2>
      <p>If <code>?format</code> is not provided, the API defaults to <b>JSON</b>.</p>
    </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(\`Value API running on http://localhost:\${PORT}\`);
});
