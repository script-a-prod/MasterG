import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { createServer } from "http";
import { Server } from "socket.io";
import Database from "better-sqlite3";
import fs from "fs";

// Initialize SQLite Database
const dbDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new Database(path.join(dbDir, "app.db"));
db.pragma("journal_mode = WAL");

// Setup schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    isActive INTEGER DEFAULT 1,
    phone TEXT
  );

  CREATE TABLE IF NOT EXISTS workplaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    status TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    startDate TEXT NOT NULL,
    status TEXT NOT NULL,
    isLocked INTEGER DEFAULT 0,
    days TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS actuals (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    date TEXT NOT NULL,
    arrivalTime TEXT,
    departureTime TEXT,
    devices TEXT,
    deviceName TEXT,
    deviceNumber TEXT,
    quantity INTEGER,
    qcStatus TEXT,
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    number TEXT NOT NULL,
    deadline TEXT NOT NULL,
    points INTEGER NOT NULL,
    price REAL NOT NULL,
    assignedUserIds TEXT NOT NULL,
    status TEXT NOT NULL,
    createdBy TEXT,
    createdAt TEXT,
    assignedAt TEXT,
    startedAt TEXT,
    assignedBy TEXT,
    assignmentConditions TEXT
  );

  CREATE TABLE IF NOT EXISTS change_requests (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    date TEXT NOT NULL,
    type TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );
`);

// Setup schema migrations for existing tables
try {
  db.exec("ALTER TABLE projects ADD COLUMN assignedAt TEXT;");
} catch (e) { /* Ignore if it already exists */ }
try {
  db.exec("ALTER TABLE projects ADD COLUMN startedAt TEXT;");
} catch (e) { /* Ignore if it already exists */ }
try {
  db.exec("ALTER TABLE projects ADD COLUMN assignedBy TEXT;");
} catch (e) { /* Ignore if it already exists */ }
try {
  db.exec("ALTER TABLE projects ADD COLUMN assignmentConditions TEXT;");
} catch (e) { /* Ignore if it already exists */ }
try {
  db.exec("ALTER TABLE users ADD COLUMN documentDetails TEXT;");
} catch (e) { /* Ignore if it already exists */ }

try {
  db.exec("ALTER TABLE users ADD COLUMN phone TEXT;");
} catch (e) { /* Ignore if it already exists */ }

// Add default admin if users table is empty
const adminCheck = db.prepare("SELECT count(*) as count FROM users").get() as { count: number };
if (adminCheck.count === 0) {
  db.prepare("INSERT INTO users (id, name, role, isActive) VALUES (?, ?, ?, ?)").run(
     "zxzxzx1!!!", "Администратор", "admin", 1
  );
  db.prepare("INSERT INTO workplaces (id, name, capacity, status) VALUES (?, ?, ?, ?)").run(
     "wp-1", "Сборка-1", 2, "active"
  );
}


async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" }
  });
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/data", (req, res) => {
    const users = db.prepare("SELECT * FROM users").all().map((u: any) => ({
      ...u, 
      isActive: !!u.isActive,
      documentDetails: u.documentDetails ? JSON.parse(u.documentDetails) : undefined
    }));
    const workplaces = db.prepare("SELECT * FROM workplaces").all();
    const plans = db.prepare("SELECT * FROM plans").all().map((p: any) => ({...p, isLocked: !!p.isLocked, days: JSON.parse(p.days)}));
    const actuals = db.prepare("SELECT * FROM actuals").all().map((a: any) => ({
        ...a, 
        devices: a.devices ? JSON.parse(a.devices) : undefined
    }));
    const changeRequests = db.prepare("SELECT * FROM change_requests").all();
    const projects = db.prepare("SELECT * FROM projects").all().map((p: any) => ({
      ...p,
      assignedUserIds: JSON.parse(p.assignedUserIds),
      assignedAt: p.assignedAt ? JSON.parse(p.assignedAt) : undefined,
      startedAt: p.startedAt ? JSON.parse(p.startedAt) : undefined
    }));
    
    res.json({ users, workplaces, plans, actuals, changeRequests, projects });
  });

  // Socket.IO for Real-time
  io.on("connection", (socket) => {
    console.log("Client connected", socket.id);

    socket.on("savePlan", (plan) => {
      const stmt = db.prepare("INSERT OR REPLACE INTO plans (id, userId, startDate, status, isLocked, days) VALUES (?, ?, ?, ?, ?, ?)");
      stmt.run(plan.id, plan.userId, plan.startDate, plan.status, plan.isLocked ? 1 : 0, JSON.stringify(plan.days));
      socket.broadcast.emit("planUpdated", plan);
    });

    socket.on("saveWorkplace", (workplace) => {
      const stmt = db.prepare("INSERT OR REPLACE INTO workplaces (id, name, capacity, status) VALUES (?, ?, ?, ?)");
      stmt.run(workplace.id, workplace.name, workplace.capacity, workplace.status);
      socket.broadcast.emit("workplaceUpdated", workplace);
    });

    socket.on("deleteWorkplace", (id) => {
      const stmt = db.prepare("DELETE FROM workplaces WHERE id = ?");
      stmt.run(id);
      socket.broadcast.emit("workplaceDeleted", id);
    });

    socket.on("saveActual", (actual) => {
      const stmt = db.prepare("INSERT OR REPLACE INTO actuals (id, userId, date, arrivalTime, departureTime, devices, deviceName, deviceNumber, quantity, qcStatus, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      stmt.run(
          actual.id, actual.userId, actual.date, actual.arrivalTime, actual.departureTime, 
          actual.devices ? JSON.stringify(actual.devices) : null,
          actual.deviceName || null, actual.deviceNumber || null, actual.quantity || null, 
          actual.qcStatus || null, actual.notes || null
      );
      socket.broadcast.emit("actualUpdated", actual);
    });

    socket.on("saveRequest", (request) => {
      const stmt = db.prepare("INSERT OR REPLACE INTO change_requests (id, userId, date, type, reason, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)");
      stmt.run(request.id, request.userId, request.date, request.type, request.reason, request.status, request.createdAt);
      socket.broadcast.emit("requestUpdated", request);
    });
    
    socket.on("saveUser", (user) => {
      // NOTE: For SQLite altering exists but it's simpler to just ignore password
      // Since it's a new VPS, it will be fresh
      const stmt = db.prepare("INSERT OR REPLACE INTO users (id, name, role, isActive, documentDetails, phone) VALUES (?, ?, ?, ?, ?, ?)");
      stmt.run(user.id, user.name, user.role, user.isActive ? 1 : 0, user.documentDetails ? JSON.stringify(user.documentDetails) : null, user.phone || null);
      socket.broadcast.emit("userUpdated", user);
    });

    socket.on("saveProject", (project) => {
      const stmt = db.prepare("INSERT OR REPLACE INTO projects (id, name, number, deadline, points, price, assignedUserIds, status, createdBy, createdAt, assignedAt, startedAt, assignedBy, assignmentConditions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      stmt.run(project.id, project.name, project.number, project.deadline, project.points, project.price, JSON.stringify(project.assignedUserIds), project.status, project.createdBy || null, project.createdAt || new Date().toISOString(), project.assignedAt ? JSON.stringify(project.assignedAt) : null, project.startedAt ? JSON.stringify(project.startedAt) : null, project.assignedBy || null, project.assignmentConditions || null);
      socket.broadcast.emit("projectUpdated", project);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
