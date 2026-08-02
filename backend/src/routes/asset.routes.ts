import express from "express";
import multer from "multer";
import * as xlsx from "xlsx";
import { prisma } from "../index";
import { protect, restrictTo } from "../middleware/auth";
import { logAudit } from "../utils/logger";
import { Role, AssetStatus } from "@prisma/client";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Helper to normalize strings for comparison
const normalizeHeader = (header: string): string => {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
};

// Map fuzzy header to schema field
const mapHeaderToField = (header: string): string | null => {
  const norm = normalizeHeader(header);
  
  if (["code", "assetcode", "equipmentcode", "equipmentid", "id"].includes(norm)) return "code";
  if (["name", "assetname", "equipmentname", "equipment", "title", "label"].includes(norm)) return "name";
  if (["category", "type", "assetcategory"].includes(norm)) return "category";
  if (["brand", "manufacturer", "make"].includes(norm)) return "brand";
  if (["model", "modelnumber"].includes(norm)) return "model";
  if (["serialnumber", "serial", "sn", "serialno"].includes(norm)) return "serialNumber";
  if (["location", "area", "room", "floor"].includes(norm)) return "location";
  if (["department", "dept", "division"].includes(norm)) return "department";
  if (["pic", "picemail", "responsible", "personincharge"].includes(norm)) return "picEmail";
  if (["purchasedate", "purchase", "boughtdate", "dateofpurchase"].includes(norm)) return "purchaseDate";
  if (["warranty", "warrantymonths", "warrantyperiod"].includes(norm)) return "warrantyMonths";
  if (["status", "condition", "state"].includes(norm)) return "status";
  
  return null;
};

// Get all assets with filters
router.get("/", protect, async (req, res) => {
  try {
    const { department, status, location, category, search } = req.query;

    const where: any = {};
    if (department) where.department = department as string;
    if (status) where.status = status as AssetStatus;
    if (location) where.location = location as string;
    if (category) where.category = category as string;
    
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: "insensitive" } },
        { code: { contains: search as string, mode: "insensitive" } },
        { brand: { contains: search as string, mode: "insensitive" } },
        { serialNumber: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const assets = await prisma.asset.findMany({
      where,
      include: {
        pic: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(assets);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single asset by ID
router.get("/:id", protect, async (req, res) => {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id: req.params.id },
      include: {
        pic: {
          select: { id: true, name: true, email: true }
        },
        schedules: true,
        pmOrders: {
          include: {
            technician: {
              select: { name: true }
            }
          },
          orderBy: { dueDate: "desc" }
        }
      }
    });

    if (!asset) {
      return res.status(404).json({ error: "Asset not found" });
    }

    res.json(asset);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create Asset
router.post("/", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const {
      code,
      name,
      category,
      brand,
      model,
      serialNumber,
      location,
      department,
      picId,
      purchaseDate,
      warrantyMonths,
      status
    } = req.body;

    if (!code || !name || !category || !location || !department) {
      return res.status(400).json({ error: "Code, name, category, location, and department are required" });
    }

    // Check if code is unique
    const existing = await prisma.asset.findUnique({ where: { code } });
    if (existing) {
      return res.status(400).json({ error: `Asset with code ${code} already exists` });
    }

    // Auto-generate QR code URL (using standard api.qrserver.com API)
    const qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(code)}`;

    const asset = await prisma.asset.create({
      data: {
        code,
        name,
        category,
        brand,
        model,
        serialNumber,
        location,
        department,
        picId: picId || null,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
        warrantyMonths: warrantyMonths ? parseInt(warrantyMonths) : null,
        status: (status as AssetStatus) || AssetStatus.OPERATIONAL,
        qrCode,
      },
    });

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "CREATE",
      target: "ASSET",
      details: `Created asset ${asset.name} (${asset.code})`,
      ipAddress: req.ip,
    });

    res.status(201).json(asset);
  } catch (error: any) {
    console.error("Create Asset Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update Asset
router.put("/:id", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const {
      code,
      name,
      category,
      brand,
      model,
      serialNumber,
      location,
      department,
      picId,
      purchaseDate,
      warrantyMonths,
      status
    } = req.body;

    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: "Asset not found" });
    }

    // If code is changing, verify unique and update QR code
    let qrCode = existing.qrCode;
    if (code && code !== existing.code) {
      const codeCheck = await prisma.asset.findUnique({ where: { code } });
      if (codeCheck) {
        return res.status(400).json({ error: `Asset with code ${code} already exists` });
      }
      qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(code)}`;
    }

    const updated = await prisma.asset.update({
      where: { id: req.params.id },
      data: {
        code: code || undefined,
        name: name || undefined,
        category: category || undefined,
        brand: brand !== undefined ? brand : undefined,
        model: model !== undefined ? model : undefined,
        serialNumber: serialNumber !== undefined ? serialNumber : undefined,
        location: location || undefined,
        department: department || undefined,
        picId: picId !== undefined ? picId : undefined,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : (purchaseDate === null ? null : undefined),
        warrantyMonths: warrantyMonths !== undefined ? (warrantyMonths ? parseInt(warrantyMonths) : null) : undefined,
        status: (status as AssetStatus) || undefined,
        qrCode,
      },
    });

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "UPDATE",
      target: "ASSET",
      details: `Updated asset ${updated.name} (${updated.code})`,
      ipAddress: req.ip,
    });

    res.json(updated);
  } catch (error: any) {
    console.error("Update Asset Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete Asset
router.delete("/:id", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN), async (req: any, res) => {
  try {
    const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: "Asset not found" });
    }

    await prisma.asset.delete({ where: { id: req.params.id } });

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "DELETE",
      target: "ASSET",
      details: `Deleted asset ${existing.name} (${existing.code})`,
      ipAddress: req.ip,
    });

    res.json({ message: "Asset deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Excel Preview and Mapping Endpoint
router.post("/preview-import", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Please upload an Excel file" });
    }

    const workbook = xlsx.read(req.file.buffer, { type: "buffer" });
    const sheetsData: any = {};
    const importErrors: string[] = [];

    // Process all worksheets
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rawRows: any[] = xlsx.utils.sheet_to_json(sheet, { header: 1 });
      
      if (rawRows.length === 0) continue;

      const headers = rawRows[0];
      const dataRows = rawRows.slice(1);

      // Detect header mappings
      const mapping: { [key: string]: string } = {};
      const inverseMapping: { [key: string]: number } = {};
      
      headers.forEach((header: any, index: number) => {
        if (!header) return;
        const schemaField = mapHeaderToField(header.toString());
        if (schemaField) {
          mapping[schemaField] = header.toString();
          inverseMapping[schemaField] = index;
        }
      });

      // Validate required mappings
      const requiredFields = ["code", "name", "category", "location", "department"];
      const missingFields = requiredFields.filter(f => inverseMapping[f] === undefined);

      if (missingFields.length > 0) {
        importErrors.push(`Sheet [${sheetName}] is missing columns representing: ${missingFields.join(", ")}`);
        continue;
      }

      // Format parsed rows
      const parsedRows = dataRows.map((row: any[], rowIndex: number) => {
        const item: any = {};
        const errors: string[] = [];

        // Helper to parse dates
        const parseExcelDate = (val: any) => {
          if (!val) return null;
          if (val instanceof Date) return val;
          // Excel serial number format
          if (typeof val === "number") {
            const date = new Date((val - 25569) * 86400 * 1000);
            return isNaN(date.getTime()) ? null : date;
          }
          const parsed = Date.parse(val.toString());
          return isNaN(parsed) ? null : new Date(parsed);
        };

        // Extract fields using mapping index
        requiredFields.forEach(f => {
          const idx = inverseMapping[f];
          const val = row[idx];
          if (val === undefined || val === null || val.toString().trim() === "") {
            errors.push(`Row ${rowIndex + 2}: Missing required field [${mapping[f]}]`);
          } else {
            item[f] = val.toString().trim();
          }
        });

        // Optional fields
        const brandIdx = inverseMapping["brand"];
        item.brand = brandIdx !== undefined && row[brandIdx] ? row[brandIdx].toString().trim() : null;

        const modelIdx = inverseMapping["model"];
        item.model = modelIdx !== undefined && row[modelIdx] ? row[modelIdx].toString().trim() : null;

        const serialIdx = inverseMapping["serialNumber"];
        item.serialNumber = serialIdx !== undefined && row[serialIdx] ? row[serialIdx].toString().trim() : null;

        const picIdx = inverseMapping["picEmail"];
        item.picEmail = picIdx !== undefined && row[picIdx] ? row[picIdx].toString().trim() : null;

        const purchaseIdx = inverseMapping["purchaseDate"];
        if (purchaseIdx !== undefined && row[purchaseIdx]) {
          const parsedDate = parseExcelDate(row[purchaseIdx]);
          if (!parsedDate) {
            errors.push(`Row ${rowIndex + 2}: Invalid date format in [${mapping["purchaseDate"]}]`);
          } else {
            item.purchaseDate = parsedDate;
          }
        } else {
          item.purchaseDate = null;
        }

        const warrantyIdx = inverseMapping["warrantyMonths"];
        if (warrantyIdx !== undefined && row[warrantyIdx]) {
          const val = parseInt(row[warrantyIdx]);
          if (isNaN(val)) {
            errors.push(`Row ${rowIndex + 2}: Warranty months must be a number in [${mapping["warrantyMonths"]}]`);
          } else {
            item.warrantyMonths = val;
          }
        } else {
          item.warrantyMonths = null;
        }

        const statusIdx = inverseMapping["status"];
        if (statusIdx !== undefined && row[statusIdx]) {
          const statusStr = row[statusIdx].toString().trim().toUpperCase().replace(" ", "_");
          if (["OPERATIONAL", "UNDER_MAINTENANCE", "BREAKDOWN", "RETIRED"].includes(statusStr)) {
            item.status = statusStr;
          } else {
            item.status = "OPERATIONAL"; // Default fallback
          }
        } else {
          item.status = "OPERATIONAL";
        }

        return {
          rowNum: rowIndex + 2,
          data: item,
          errors,
        };
      });

      sheetsData[sheetName] = {
        headers,
        mappedFields: mapping,
        rows: parsedRows,
      };
    }

    res.json({
      sheets: sheetsData,
      errors: importErrors,
    });
  } catch (error: any) {
    console.error("Excel preview error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Confirm Excel Import Save Endpoint
router.post("/confirm-import", protect, restrictTo(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR), async (req: any, res) => {
  try {
    const { items } = req.body; // Array of items to import

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "No items provided for import" });
    }

    const createdAssets = [];
    const skippedAssets = [];

    // Batch insert assets
    for (const item of items) {
      try {
        const { code, name, category, brand, model, serialNumber, location, department, picEmail, purchaseDate, warrantyMonths, status } = item;

        // Check duplicate code
        const exists = await prisma.asset.findUnique({ where: { code } });
        if (exists) {
          skippedAssets.push({ code, reason: "Duplicate Asset Code" });
          continue;
        }

        // Try to lookup User by email if PIC provided
        let picId = null;
        if (picEmail) {
          const user = await prisma.user.findUnique({ where: { email: picEmail } });
          if (user) picId = user.id;
        }

        const qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(code)}`;

        const asset = await prisma.asset.create({
          data: {
            code,
            name,
            category,
            brand,
            model,
            serialNumber,
            location,
            department,
            picId,
            purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
            warrantyMonths: warrantyMonths ? parseInt(warrantyMonths) : null,
            status: (status as AssetStatus) || AssetStatus.OPERATIONAL,
            qrCode,
          }
        });
        createdAssets.push(asset);
      } catch (err: any) {
        skippedAssets.push({ code: item.code, reason: err.message });
      }
    }

    // Audit log
    await logAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: "IMPORT",
      target: "ASSET",
      details: `Imported ${createdAssets.length} assets, skipped ${skippedAssets.length}`,
      ipAddress: req.ip,
    });

    res.json({
      message: `Successfully imported ${createdAssets.length} assets.`,
      createdCount: createdAssets.length,
      skipped: skippedAssets,
    });
  } catch (error: any) {
    console.error("Excel import confirm error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
