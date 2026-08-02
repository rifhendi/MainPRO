import express from "express";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { logAudit } from "../utils/logger";
import { Role } from "@prisma/client";

const router = express.Router();

// Get all checklist templates
router.get("/", protect, async (req, res) => {
  try {
    const templates = await prisma.checklistTemplate.findMany({
      orderBy: { category: "asc" }
    });
    res.json(templates);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get checklist template by asset category
router.get("/category/:category", protect, async (req, res) => {
  try {
    const { category } = req.params;
    
    let template = await prisma.checklistTemplate.findFirst({
      where: { category: { equals: category, mode: "insensitive" } }
    });

    // Fallback default checklist if none is configured
    if (!template) {
      let defaultItems: string[] = ["Clean Body", "Inspect Connectors", "Verify Operation", "Check Cable"];
      
      const catLower = category.toLowerCase();
      if (catLower.includes("printer")) {
        defaultItems = ["Clean Roller", "Test Print", "Check Cable", "Clean Body"];
      } else if (catLower.includes("switch") || catLower.includes("network")) {
        defaultItems = ["Check Power", "Check Fan", "Check Temperature", "Check Ports"];
      } else if (catLower.includes("hvac") || catLower.includes("ac")) {
        defaultItems = ["Clean Filter", "Check Gas Pressure", "Check Fan Noise", "Check Thermostat"];
      }

      return res.json({
        id: "default",
        category,
        items: defaultItems,
        isDefault: true,
      });
    }

    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create/Update checklist template
router.post("/", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { category, items } = req.body;

    if (!category || !items || !Array.isArray(items)) {
      return res.status(400).json({ error: "Category and items (array of strings) are required" });
    }

    // Check if category already has a checklist
    const existing = await prisma.checklistTemplate.findUnique({
      where: { category }
    });

    let template;
    if (existing) {
      template = await prisma.checklistTemplate.update({
        where: { id: existing.id },
        data: { items },
      });
    } else {
      template = await prisma.checklistTemplate.create({
        data: { category, items },
      });
    }

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: existing ? "UPDATE" : "CREATE",
      target: "CHECKLIST",
      details: `${existing ? "Updated" : "Created"} checklist template for ${category}`,
      ipAddress: req.ip,
    });

    res.json(template);
  } catch (error: any) {
    console.error("Save Checklist Template Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete checklist template
router.delete("/:id", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN), async (req: any, res) => {
  try {
    const existing = await prisma.checklistTemplate.findUnique({
      where: { id: req.params.id }
    });

    if (!existing) {
      return res.status(404).json({ error: "Checklist template not found" });
    }

    await prisma.checklistTemplate.delete({
      where: { id: req.params.id }
    });

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "DELETE",
      target: "CHECKLIST",
      details: `Deleted checklist template for ${existing.category}`,
      ipAddress: req.ip,
    });

    res.json({ message: "Checklist template deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
