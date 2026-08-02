import express from "express";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { logAudit } from "../utils/logger";
import { Role } from "@prisma/client";

const router = express.Router();

// Get settings
router.get("/", protect, async (req, res) => {
  try {
    let setting = await prisma.setting.findUnique({
      where: { id: "default" }
    });

    if (!setting) {
      setting = await prisma.setting.create({
        data: {
          id: "default",
          companyName: "MaintAI Industrial Solutions",
          workingDays: [1, 2, 3, 4, 5], // Monday - Friday
          holidayCalendar: [],
        }
      });
    }

    res.json(setting);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update settings (Admin/Super Admin only)
router.put("/", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN), async (req: any, res) => {
  try {
    const { companyName, companyLogo, workingDays, holidayCalendar } = req.body;

    let setting = await prisma.setting.findUnique({
      where: { id: "default" }
    });

    if (!setting) {
      setting = await prisma.setting.create({
        data: {
          id: "default",
          companyName: companyName || "MaintAI Industrial Solutions",
          companyLogo: companyLogo || null,
          workingDays: workingDays || [1, 2, 3, 4, 5],
          holidayCalendar: holidayCalendar || [],
        }
      });
    } else {
      setting = await prisma.setting.update({
        where: { id: "default" },
        data: {
          companyName: companyName !== undefined ? companyName : undefined,
          companyLogo: companyLogo !== undefined ? companyLogo : undefined,
          workingDays: workingDays !== undefined ? workingDays : undefined,
          holidayCalendar: holidayCalendar !== undefined ? holidayCalendar : undefined,
        }
      });
    }

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "UPDATE",
      target: "SETTINGS",
      details: `Updated company profile / system settings`,
      ipAddress: req.ip,
    });

    res.json(setting);
  } catch (error: any) {
    console.error("Update Settings Error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
