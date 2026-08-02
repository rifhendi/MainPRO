import express from "express";
import { prisma } from "../index";
import { protect } from "../middleware/auth";
import { PMStatus, AssetStatus, PMOrder } from "@prisma/client";
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import * as xlsx from "xlsx";

const router = express.Router();

// GET dashboard and analytics stats
router.get("/stats", protect, async (req, res) => {
  try {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const weekStart = startOfWeek(now);
    const weekEnd = endOfWeek(now);
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // 1. KPI Counts
    const pmTodayCount = await prisma.pMOrder.count({
      where: {
        dueDate: { gte: todayStart, lte: todayEnd }
      }
    });

    const pmThisWeekCount = await prisma.pMOrder.count({
      where: {
        dueDate: { gte: weekStart, lte: weekEnd }
      }
    });

    const pmThisMonthCount = await prisma.pMOrder.count({
      where: {
        dueDate: { gte: monthStart, lte: monthEnd }
      }
    });

    const completedCount = await prisma.pMOrder.count({
      where: {
        status: PMStatus.APPROVED,
        completedDate: { gte: monthStart, lte: monthEnd }
      }
    });

    const overdueCount = await prisma.pMOrder.count({
      where: {
        dueDate: { lt: now },
        status: { notIn: [PMStatus.APPROVED, PMStatus.REJECTED] }
      }
    });

    const waitingApprovalCount = await prisma.pMOrder.count({
      where: {
        status: PMStatus.PENDING_APPROVAL
      }
    });

    // 2. Asset Health Calculation
    const totalAssets = await prisma.asset.count();
    const operationalAssets = await prisma.asset.count({
      where: { status: AssetStatus.OPERATIONAL }
    });
    const assetHealthRate = totalAssets > 0 ? Math.round((operationalAssets / totalAssets) * 100) : 100;

    // 3. Upcoming PM Orders (limit to 5)
    const upcomingPMs = await prisma.pMOrder.findMany({
      where: {
        status: PMStatus.SCHEDULED,
        dueDate: { gte: now }
      },
      include: {
        asset: {
          select: { code: true, name: true, location: true }
        },
        technician: {
          select: { name: true }
        }
      },
      orderBy: { dueDate: "asc" },
      take: 5
    });

    // 4. Monthly PM (Past 6 Months)
    const monthlyPMData = [];
    for (let i = 5; i >= 0; i--) {
      const targetMonthStart = startOfMonth(subMonths(now, i));
      const targetMonthEnd = endOfMonth(subMonths(now, i));
      const monthLabel = format(targetMonthStart, "MMM yyyy");

      const scheduled = await prisma.pMOrder.count({
        where: {
          dueDate: { gte: targetMonthStart, lte: targetMonthEnd }
        }
      });

      const completed = await prisma.pMOrder.count({
        where: {
          status: PMStatus.APPROVED,
          completedDate: { gte: targetMonthStart, lte: targetMonthEnd }
        }
      });

      monthlyPMData.push({
        month: monthLabel,
        scheduled,
        completed
      });
    }

    // 5. PM by Asset Type (Category Breakdown)
    const assets = await prisma.asset.findMany({
      select: { category: true }
    });
    const categoryCounts: { [key: string]: number } = {};
    assets.forEach(a => {
      categoryCounts[a.category] = (categoryCounts[a.category] || 0) + 1;
    });
    const pmByAssetType = Object.keys(categoryCounts).map(cat => ({
      category: cat,
      count: categoryCounts[cat]
    }));

    // 6. Top Problem Assets (based on reject count or breakdown status)
    const topProblemAssets = await prisma.asset.findMany({
      where: {
        OR: [
          { status: AssetStatus.BREAKDOWN },
          { status: AssetStatus.UNDER_MAINTENANCE }
        ]
      },
      include: {
        pmOrders: {
          where: { status: PMStatus.REJECTED }
        }
      },
      take: 5
    });

    const mappedProblemAssets = topProblemAssets.map(a => ({
      id: a.id,
      code: a.code,
      name: a.name,
      status: a.status,
      failures: a.pmOrders.length + (a.status === AssetStatus.BREAKDOWN ? 2 : 1)
    })).sort((a, b) => b.failures - a.failures);

    // 7. PM Completion Rate (this month)
    const thisMonthTotal = await prisma.pMOrder.count({
      where: {
        dueDate: { gte: monthStart, lte: monthEnd }
      }
    });
    const completionRate = thisMonthTotal > 0 ? Math.round((completedCount / thisMonthTotal) * 100) : 100;

    res.json({
      kpis: {
        pmToday: pmTodayCount,
        pmThisWeek: pmThisWeekCount,
        pmThisMonth: pmThisMonthCount,
        completed: completedCount,
        overdue: overdueCount,
        waitingApproval: waitingApprovalCount,
        assetHealth: assetHealthRate
      },
      charts: {
        monthlyPM: monthlyPMData,
        pmCompletionRate: completionRate,
        pmByAssetType,
        topProblemAssets: mappedProblemAssets
      },
      upcomingPMs
    });
  } catch (error: any) {
    console.error("Dashboard Stats Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// EXPORT TO EXCEL
router.get("/export/excel", protect, async (req, res) => {
  try {
    const assets = await prisma.asset.findMany({
      include: {
        pic: { select: { name: true, email: true } },
        pmOrders: true
      }
    });

    // Create asset worksheet data
    const assetData = assets.map(a => ({
      "Asset Code": a.code,
      "Asset Name": a.name,
      "Category": a.category,
      "Brand": a.brand || "",
      "Model": a.model || "",
      "Serial Number": a.serialNumber || "",
      "Location": a.location,
      "Department": a.department,
      "PIC": a.pic ? `${a.pic.name} (${a.pic.email})` : "Unassigned",
      "Purchase Date": a.purchaseDate ? a.purchaseDate.toISOString().split("T")[0] : "",
      "Warranty (Months)": a.warrantyMonths || "",
      "Status": a.status,
      "Total PM Tasks": a.pmOrders.length,
      "Completed PMs": a.pmOrders.filter((o: PMOrder) => o.status === PMStatus.APPROVED).length
    }));

    // Create pm orders worksheet data
    const pmOrders = await prisma.pMOrder.findMany({
      include: {
        asset: { select: { code: true, name: true } },
        technician: { select: { name: true } }
      }
    });

    const pmData = pmOrders.map((p) => ({
      "PM ID": p.id,
      "Asset Code": p.asset.code,
      "Asset Name": p.asset.name,
      "PM Title": p.title,
      "Description": p.description || "",
      "Due Date": p.dueDate.toISOString().split("T")[0],
      "Completed Date": p.completedDate ? p.completedDate.toISOString().split("T")[0] : "",
      "Status": p.status,
      "Technician": p.technician ? p.technician.name : "Unassigned",
      "Technician Notes": p.technicianNotes || "",
      "Supervisor Remarks": p.remarks || ""
    }));

    // Create sheets using XLSX
    const wb = xlsx.utils.book_new();
    const wsAssets = xlsx.utils.json_to_sheet(assetData);
    const wsPM = xlsx.utils.json_to_sheet(pmData);

    xlsx.utils.book_append_sheet(wb, wsAssets, "Assets Directory");
    xlsx.utils.book_append_sheet(wb, wsPM, "PM Records");

    const buffer = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", "attachment; filename=MaintAI_Maintenance_Report.xlsx");
    res.send(buffer);
  } catch (error: any) {
    console.error("Excel Export Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// EXPORT TO PDF (Clean JSON payload for PDF display/print on client side)
// For maximum stability and aesthetic layout, we return a fully formatted PDF report schema
// which the frontend prints or renders beautifully via window.print() styled layouts.
router.get("/export/pdf", protect, async (req, res) => {
  try {
    const assetsCount = await prisma.asset.count();
    const breakdownCount = await prisma.asset.count({ where: { status: AssetStatus.BREAKDOWN } });
    const maintenanceCount = await prisma.asset.count({ where: { status: AssetStatus.UNDER_MAINTENANCE } });
    
    const pms = await prisma.pMOrder.findMany({
      include: {
        asset: true,
        technician: { select: { name: true } }
      },
      orderBy: { dueDate: "desc" },
      take: 20
    });

    res.json({
      generatedAt: new Date().toISOString(),
      summary: {
        totalAssets: assetsCount,
        breakdownCount,
        maintenanceCount,
        operationalCount: assetsCount - (breakdownCount + maintenanceCount),
      },
      recentPMs: pms.map((p) => ({
        code: p.asset.code,
        asset: p.asset.name,
        title: p.title,
        dueDate: p.dueDate.toISOString().split("T")[0],
        status: p.status,
        technician: p.technician ? p.technician.name : "Unassigned"
      }))
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
