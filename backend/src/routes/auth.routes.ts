import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { logAudit } from "../utils/logger";
import { Role } from "@prisma/client";

const router = express.Router();

// Register a new user (Admin or Super Admin only)
router.post("/register", async (req: any, res) => {
  try {
    const { email, password, name, role, department } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: "Email, password and name are required" });
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({ error: "User with this email already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role: (role as Role) || Role.VIEWER,
        department: department || null,
      },
    });

    // Audit log
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "REGISTER",
      target: "USER",
      details: `Registered user ${user.name} with role ${user.role}`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
      },
    });
  } catch (error: any) {
    console.error("Register Error:", error);
    res.status(500).json({ error: error.message || "Internal server error" });
  }
});

// Login
router.post("/login", async (req: any, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.active) {
      return res.status(401).json({ error: "Invalid email or inactive user account" });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || "maint-ai-super-secret-key-change-in-production",
      { expiresIn: "30d" }
    );

    // Audit log
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "LOGIN",
      target: "USER",
      details: `User logged in: ${user.name}`,
      ipAddress: req.ip,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
      },
    });
  } catch (error: any) {
    console.error("Login Error:", error);
    res.status(500).json({ error: error.message || "Internal server error" });
  }
});

// Get current user details
router.get("/me", protect, async (req: any, res) => {
  res.json({ user: req.user });
});

// Get all users (for assignment dropdowns, etc.)
router.get("/users", protect, async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        active: true,
      },
      orderBy: { name: "asc" },
    });
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update user status/details (Admin/Super Admin only)
router.put("/users/:id", protect, restrictTo(Role.ADMIN, Role.SUPER_ADMIN), async (req: any, res) => {
  try {
    const { name, role, department, active, password } = req.body;
    const { id } = req.params;

    const data: any = {};
    if (name) data.name = name;
    if (role) data.role = role as Role;
    if (department !== undefined) data.department = department;
    if (active !== undefined) data.active = active;
    if (password) {
      data.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        active: true,
      },
    });

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "UPDATE",
      target: "USER",
      details: `Updated user profile of ${updatedUser.name} (${updatedUser.id})`,
      ipAddress: req.ip,
    });

    res.json(updatedUser);
  } catch (error: any) {
    console.error("Update User Error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
