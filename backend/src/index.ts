import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import path from "path";
import fs from "fs";

// Routes imports
import authRoutes from "./routes/auth.routes";
import assetRoutes from "./routes/asset.routes";
import pmRoutes from "./routes/pm.routes";
import checklistRoutes from "./routes/checklist.routes";
import aiRoutes from "./routes/ai.routes";
import reportRoutes from "./routes/report.routes";
import logRoutes from "./routes/log.routes";
import settingsRoutes from "./routes/settings.routes";

dotenv.config();

const app = express();
const server = http.createServer(app);

// CORS setup
const corsOptions = {
  origin: "*", // Adjust in production
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Ensure uploads folder exists and serve it statically
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR);
}
app.use("/uploads", express.static(UPLOADS_DIR));

// Initialize Prisma
export const prisma = new PrismaClient();

// Initialize Socket.io
export const io = new Server(server, {
  cors: corsOptions,
});

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);
  
  socket.on("join-room", (room) => {
    socket.join(room);
    console.log(`Socket ${socket.id} joined room ${room}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// Middleware to inject Socket.io to request
app.use((req: any, res, next) => {
  req.io = io;
  next();
});

// Root route
app.get("/", (req, res) => {
  res.json({ message: "MaintAI Enterprise Maintenance API - Running" });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/pm", pmRoutes);
app.use("/api/checklists", checklistRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/logs", logRoutes);
app.use("/api/settings", settingsRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandle Error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  try {
    await prisma.$connect();
    console.log("Connected to database successfully via Prisma");
  } catch (error) {
    console.error("Prisma database connection error:", error);
  }
});
