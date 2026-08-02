import express from "express";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { Role } from "@prisma/client";

const router = express.Router();

// Get audit logs (Admin/Super Admin only)
router.get("/", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN), async (req, res) => {
  try {
    const { action, target, userId, search, limit = "100", offset = "0" } = req.query;

    const where: any = {};
    if (action) where.action = action as string;
    if (target) where.target = target as string;
    if (userId) where.userId = userId as string;

    if (search) {
      where.OR = [
        { userEmail: { contains: search as string, mode: "insensitive" } },
        { details: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true }
        }
      },
      orderBy: { createdAt: "desc" },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
    });

    const total = await prisma.auditLog.count({ where });

    res.json({ logs, total });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
