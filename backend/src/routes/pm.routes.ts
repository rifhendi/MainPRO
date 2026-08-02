import express from "express";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { logAudit } from "../utils/logger";
import { Role, PMStatus, PMFrequency, PMOrder } from "@prisma/client";
import { addDays, addWeeks, addMonths, addYears } from "date-fns";
import multer from "multer";
import path from "path";

const router = express.Router();

// Configure local disk storage for uploaded photos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// Local Photo Upload Endpoint
router.post("/upload", protect, upload.single("image"), (req: any, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file uploaded" });
    }
    // Return relative URL or absolute URL
    const imageUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// HELPER: Auto-generate the next due date based on frequency
const calculateNextDueDate = (currentDate: Date, frequency: PMFrequency): Date => {
  switch (frequency) {
    case PMFrequency.DAILY:
      return addDays(currentDate, 1);
    case PMFrequency.WEEKLY:
      return addDays(currentDate, 7);
    case PMFrequency.MONTHLY:
      return addMonths(currentDate, 1);
    case PMFrequency.QUARTERLY:
      return addMonths(currentDate, 3);
    case PMFrequency.YEARLY:
      return addYears(currentDate, 1);
    default:
      return addMonths(currentDate, 1);
  }
};

// AUTO GENERATION FUNCTION & ENDPOINT
// This generates scheduled PM orders when a schedule's nextDueDate has passed
export const autoGeneratePMOrders = async () => {
  const now = new Date();
  
  // Find active schedules that are due for a new PM order
  const dueSchedules = await prisma.pMSchedule.findMany({
    where: {
      active: true,
      nextDueDate: { lte: now }
    },
    include: {
      asset: true
    }
  });

  const generatedOrders: PMOrder[] = [];

  for (const schedule of dueSchedules) {
    // 1. Fetch checklist template for the asset category
    const checklistTemplate = await prisma.checklistTemplate.findFirst({
      where: { category: { equals: schedule.asset.category, mode: "insensitive" } }
    });

    const tasks = checklistTemplate 
      ? (checklistTemplate.items as string[]) 
      : ["General Inspection", "Clean Body", "Inspect Cables", "Test Operation"];

    const checklistData = tasks.map(task => ({ task, checked: false }));

    // 2. Create the PM order
    const order = await prisma.pMOrder.create({
      data: {
        scheduleId: schedule.id,
        assetId: schedule.assetId,
        title: `PM - ${schedule.asset.name} (${schedule.frequency})`,
        description: `Scheduled maintenance for asset ${schedule.asset.code} with frequency ${schedule.frequency}`,
        dueDate: schedule.nextDueDate,
        status: PMStatus.SCHEDULED,
        checklistData,
        beforePhotos: [],
        afterPhotos: [],
      }
    });

    // 3. Update the schedule nextDueDate
    const updatedNextDueDate = calculateNextDueDate(schedule.nextDueDate, schedule.frequency);
    await prisma.pMSchedule.update({
      where: { id: schedule.id },
      data: { nextDueDate: updatedNextDueDate }
    });

    generatedOrders.push(order);
    
    // Log to Audit
    await logAudit({
      action: "AUTO_GENERATE",
      target: "PM_ORDER",
      details: `Auto-generated PM order ${order.id} for asset ${schedule.asset.code}. Next schedule updated to ${updatedNextDueDate.toISOString().split("T")[0]}`
    });
  }

  return generatedOrders;
};

// Route to trigger auto-generation manually
router.post("/schedules/generate", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const orders = await autoGeneratePMOrders();
    
    // Notify clients about dashboard updates via realtime
    if (orders.length > 0) {
      req.io?.emit("pm-updated", { type: "AUTO_GENERATE", count: orders.length });
    }
    
    res.json({
      message: `Checked schedules. Generated ${orders.length} new PM orders.`,
      generatedCount: orders.length,
      orders,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET all PM schedules
router.get("/schedules", protect, async (req, res) => {
  try {
    const schedules = await prisma.pMSchedule.findMany({
      include: {
        asset: {
          select: { id: true, name: true, code: true, category: true, location: true }
        }
      },
      orderBy: { nextDueDate: "asc" }
    });
    res.json(schedules);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// CREATE PM schedule
router.post("/schedules", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { assetId, frequency, startDate } = req.body;

    if (!assetId || !frequency || !startDate) {
      return res.status(400).json({ error: "AssetId, frequency and startDate are required" });
    }

    const start = new Date(startDate);
    
    const schedule = await prisma.pMSchedule.create({
      data: {
        assetId,
        frequency: frequency as PMFrequency,
        startDate: start,
        nextDueDate: start, // first run starts on start date
        active: true
      },
      include: {
        asset: true
      }
    });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "CREATE",
      target: "PM_SCHEDULE",
      details: `Created PM schedule for asset ${schedule.asset.code} (${schedule.frequency}) starting ${startDate}`,
      ipAddress: req.ip,
    });

    res.status(201).json(schedule);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE PM schedule
router.put("/schedules/:id", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { frequency, nextDueDate, active } = req.body;

    const existing = await prisma.pMSchedule.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM schedule not found" });
    }

    const updated = await prisma.pMSchedule.update({
      where: { id: req.params.id },
      data: {
        frequency: frequency as PMFrequency || undefined,
        nextDueDate: nextDueDate ? new Date(nextDueDate) : undefined,
        active: active !== undefined ? active : undefined
      }
    });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "UPDATE",
      target: "PM_SCHEDULE",
      details: `Updated PM schedule for asset ${existing.asset.code}. Active: ${updated.active}`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE PM schedule
router.delete("/schedules/:id", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN), async (req: any, res) => {
  try {
    const existing = await prisma.pMSchedule.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM schedule not found" });
    }

    await prisma.pMSchedule.delete({ where: { id: req.params.id } });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "DELETE",
      target: "PM_SCHEDULE",
      details: `Deleted PM schedule for asset ${existing.asset.code}`,
      ipAddress: req.ip,
    });

    res.json({ message: "Schedule deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET all PM orders with filters
router.get("/orders", protect, async (req, res) => {
  try {
    const { status, technicianId, assetId, category, department, overdue } = req.query;

    const where: any = {};
    if (status) where.status = status as PMStatus;
    if (technicianId) where.technicianId = technicianId as string;
    if (assetId) where.assetId = assetId as string;
    
    // Overdue PM check
    if (overdue === "true") {
      where.dueDate = { lt: new Date() };
      where.status = { notIn: [PMStatus.APPROVED, PMStatus.REJECTED] };
    }

    // Filters spanning relational tables (category, department)
    if (category || department) {
      where.asset = {};
      if (category) where.asset.category = category as string;
      if (department) where.asset.department = department as string;
    }

    const orders = await prisma.pMOrder.findMany({
      where,
      include: {
        asset: {
          select: { id: true, name: true, code: true, category: true, location: true, department: true }
        },
        technician: {
          select: { id: true, name: true, email: true }
        },
        reviewer: {
          select: { id: true, name: true }
        }
      },
      orderBy: { dueDate: "asc" }
    });

    res.json(orders);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET single PM order by ID
router.get("/orders/:id", protect, async (req, res) => {
  try {
    const order = await prisma.pMOrder.findUnique({
      where: { id: req.params.id },
      include: {
        asset: true,
        technician: {
          select: { id: true, name: true, email: true }
        },
        reviewer: {
          select: { id: true, name: true }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: "PM Order not found" });
    }

    res.json(order);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// CREATE PM order manually
router.post("/orders", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { assetId, title, description, dueDate, technicianId } = req.body;

    if (!assetId || !title || !dueDate) {
      return res.status(400).json({ error: "AssetId, title, and dueDate are required" });
    }

    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) {
      return res.status(404).json({ error: "Asset not found" });
    }

    // Fetch checklist default for asset
    const checklistTemplate = await prisma.checklistTemplate.findFirst({
      where: { category: { equals: asset.category, mode: "insensitive" } }
    });

    const tasks = checklistTemplate 
      ? (checklistTemplate.items as string[]) 
      : ["General Inspection", "Clean Body", "Inspect Cables", "Test Operation"];

    const checklistData = tasks.map(task => ({ task, checked: false }));

    const order = await prisma.pMOrder.create({
      data: {
        assetId,
        title,
        description: description || null,
        dueDate: new Date(dueDate),
        technicianId: technicianId || null,
        status: PMStatus.SCHEDULED,
        checklistData,
        beforePhotos: [],
        afterPhotos: [],
      },
      include: {
        asset: true
      }
    });

    // Realtime Notify
    req.io?.emit("pm-updated", { type: "MANUAL_CREATE", orderId: order.id });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "CREATE",
      target: "PM_ORDER",
      details: `Created manual PM order for asset ${order.asset.code} due ${dueDate}`,
      ipAddress: req.ip,
    });

    res.status(201).json(order);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// TECHNICIAN COMPLETE PM (Submit checklist and notes)
router.put("/orders/:id/complete", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.TECHNICIAN), async (req: any, res) => {
  try {
    const { checklistData, beforePhotos, afterPhotos, technicianNotes } = req.body;

    const existing = await prisma.pMOrder.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM Order not found" });
    }

    const updated = await prisma.pMOrder.update({
      where: { id: req.params.id },
      data: {
        checklistData: checklistData || undefined,
        beforePhotos: beforePhotos || undefined,
        afterPhotos: afterPhotos || undefined,
        technicianNotes: technicianNotes !== undefined ? technicianNotes : undefined,
        status: PMStatus.PENDING_APPROVAL,
        technicianId: req.user?.id, // Assigner / technician who does it
      }
    });

    // Realtime Notify
    req.io?.emit("pm-updated", { type: "COMPLETED", orderId: updated.id });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "UPDATE",
      target: "PM_ORDER",
      details: `Technician ${req.user?.name} submitted PM order for review: Asset ${existing.asset.code}`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// SUPERVISOR REVIEW: APPROVE
router.post("/orders/:id/approve", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { remarks } = req.body;

    const existing = await prisma.pMOrder.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM Order not found" });
    }

    const updated = await prisma.pMOrder.update({
      where: { id: req.params.id },
      data: {
        status: PMStatus.APPROVED,
        remarks: remarks || null,
        completedDate: new Date(),
        reviewerId: req.user?.id,
        reviewDate: new Date(),
      }
    });

    // Realtime Notify
    req.io?.emit("pm-updated", { type: "APPROVED", orderId: updated.id });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "APPROVE",
      target: "PM_ORDER",
      details: `Supervisor approved PM order for asset ${existing.asset.code}`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// SUPERVISOR REVIEW: REJECT
router.post("/orders/:id/reject", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { remarks } = req.body;

    if (!remarks) {
      return res.status(400).json({ error: "Remarks/rejection notes are required" });
    }

    const existing = await prisma.pMOrder.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM Order not found" });
    }

    const updated = await prisma.pMOrder.update({
      where: { id: req.params.id },
      data: {
        status: PMStatus.REJECTED,
        remarks,
        reviewerId: req.user?.id,
        reviewDate: new Date(),
      }
    });

    // Realtime Notify
    req.io?.emit("pm-updated", { type: "REJECTED", orderId: updated.id });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "REJECT",
      target: "PM_ORDER",
      details: `Supervisor rejected PM order for asset ${existing.asset.code}`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// SUPERVISOR REVIEW: REQUEST REVISION
router.post("/orders/:id/revision", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { remarks } = req.body;

    if (!remarks) {
      return res.status(400).json({ error: "Remarks outlining revision requirements are required" });
    }

    const existing = await prisma.pMOrder.findUnique({
      where: { id: req.params.id },
      include: { asset: true }
    });

    if (!existing) {
      return res.status(404).json({ error: "PM Order not found" });
    }

    const updated = await prisma.pMOrder.update({
      where: { id: req.params.id },
      data: {
        status: PMStatus.REVISION_REQUIRED,
        remarks,
        reviewerId: req.user?.id,
        reviewDate: new Date(),
      }
    });

    // Realtime Notify
    req.io?.emit("pm-updated", { type: "REVISION", orderId: updated.id });

    // Audit Log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "REVISION",
      target: "PM_ORDER",
      details: `Supervisor requested revision on PM order for asset ${existing.asset.code}`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
