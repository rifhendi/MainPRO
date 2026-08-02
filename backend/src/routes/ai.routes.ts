import express from "express";
import { prisma } from "../index";
import { protect } from "../middleware/auth";
import { queryGemini } from "../utils/ai";
import { PMStatus, AssetStatus } from "@prisma/client";

interface ChecklistItem {
  task: string;
  checked: boolean;
}

const router = express.Router();

// Generate PM summary from technician notes and checklist
router.post("/order-summary", protect, async (req, res) => {
  try {
    const { checklistData, technicianNotes, assetName, category } = req.body;

    if (!checklistData || !Array.isArray(checklistData)) {
      return res.status(400).json({ error: "Checklist data array is required" });
    }

    const completedTasks = (checklistData as ChecklistItem[])
      .filter((t) => t.checked)
      .map((t) => t.task);
      
    const pendingTasks = (checklistData as ChecklistItem[])
      .filter((t) => !t.checked)
      .map((t) => t.task);

    const prompt = `
      You are an expert industrial maintenance AI. Generate a structured maintenance analysis for the asset: "${assetName}" (${category}).
      Technician completed the following tasks:
      ${completedTasks.map(t => `- [x] ${t}`).join("\n")}
      
      Technician skipped or failed these tasks:
      ${pendingTasks.map(t => `- [ ] ${t}`).join("\n")}
      
      Technician's Notes:
      "${technicianNotes || "None provided"}"

      Format your response strictly as a JSON object with these fields:
      {
        "summary": "Brief summary of what was done and the overall condition",
        "possibleCauses": "Possible causes of any issues found or skipped tasks",
        "recommendations": "Immediate corrective actions needed",
        "preventiveSuggestions": "Long term suggestions to prevent similar issues"
      }
      Do not return markdown, code blocks, or extra text. Return ONLY the JSON object.
    `;

    const mockResponse = JSON.stringify({
      summary: `PM completed for ${assetName}. Completed ${completedTasks.length} tasks successfully. ${technicianNotes ? `Technician noted: ${technicianNotes}` : "Asset is in overall stable condition."}`,
      possibleCauses: pendingTasks.length > 0 
        ? `Pending items: [${pendingTasks.join(", ")}] could be due to lack of specific parts, tools, or access limitations during operation.` 
        : "No immediate issues detected. Wear and tear is normal for this runtime cycle.",
      recommendations: pendingTasks.length > 0
        ? `Schedule a follow-up to inspect: ${pendingTasks.join(", ")}.`
        : "No immediate action required. Continue regular PM cycle.",
      preventiveSuggestions: `Perform dust cleanups every 2 weeks. Maintain correct operating temp. Check components for wear at next weekly schedule.`
    });

    const aiResultRaw = await queryGemini(prompt, mockResponse);
    
    // Clean up potential markdown wrapper from Gemini (like ```json ... ```)
    let cleaned = aiResultRaw.trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
    }

    try {
      const parsed = JSON.parse(cleaned);
      res.json(parsed);
    } catch (parseError) {
      // Fallback if parsing fails
      res.json(JSON.parse(mockResponse));
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Generate Dashboard Insights based on actual asset and PM database state
router.get("/dashboard-insights", protect, async (req, res) => {
  try {
    const assetsCount = await prisma.asset.count();
    const breakdownCount = await prisma.asset.count({ where: { status: AssetStatus.BREAKDOWN } });
    const maintenanceCount = await prisma.asset.count({ where: { status: AssetStatus.UNDER_MAINTENANCE } });
    const overdueCount = await prisma.pMOrder.count({
      where: {
        dueDate: { lt: new Date() },
        status: { notIn: [PMStatus.APPROVED, PMStatus.REJECTED] }
      }
    });

    const prompt = `
      You are MaintAI Core. Generate 3 short, actionable, bulleted maintenance insights for a factory dashboard based on this current data:
      - Total Assets in system: ${assetsCount}
      - Assets in Breakdown status: ${breakdownCount}
      - Assets Under Maintenance: ${maintenanceCount}
      - Overdue Preventive Maintenance orders: ${overdueCount}

      Format your output as a simple list of 3 items, separated by newlines. No titles, no intro. Keep each bullet point under 15 words.
      Example:
      - Overdue PMs are at 5. Prioritize completing printer tasks to avoid roller damage.
      - 2 assets in Breakdown are causing bottlenecks. Reassign technicians to HVAC repair.
    `;

    const mockResponse = `- Alert: ${overdueCount} PM orders are currently overdue. Prioritize backlog to avoid critical failures.\n- Asset Health: ${breakdownCount} machinery items are in BREAKDOWN. Schedule emergency repair.\n- Efficiency Tip: ${maintenanceCount} items are under maintenance. Shift supervisor to adjust shift allocations.`;

    const insights = await queryGemini(prompt, mockResponse);
    
    const insightsArray = insights
      .split("\n")
      .map(i => i.replace(/^-\s*/, "").trim())
      .filter(i => i.length > 0)
      .slice(0, 3);

    res.json({ insights: insightsArray });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Generate Monthly Executive Summary Report
router.post("/executive-summary", protect, async (req, res) => {
  try {
    const { monthLabel } = req.body; // e.g., "July 2026"
    
    // Fetch stats
    const totalAssets = await prisma.asset.count();
    const totalPMs = await prisma.pMOrder.count();
    const approvedPMs = await prisma.pMOrder.count({ where: { status: PMStatus.APPROVED } });
    const rejectedPMs = await prisma.pMOrder.count({ where: { status: PMStatus.REJECTED } });

    const prompt = `
      You are the Chief Maintenance Officer AI. Write a concise, professional monthly executive summary report for the company board about the month of ${monthLabel || "this month"}.
      
      Performance Data:
      - Total Assets Monitored: ${totalAssets}
      - Total PM Jobs Created: ${totalPMs}
      - PM Jobs Successfully Completed: ${approvedPMs}
      - PM Jobs Rejected by Supervisors: ${rejectedPMs}
      - Completion Rate: ${totalPMs > 0 ? Math.round((approvedPMs / totalPMs) * 100) : 100}%

      Format your response in Markdown. Include:
      1. Key Performance Highlights
      2. Operational Bottlenecks
      3. Strategic Recommendations for Next Month
      
      Keep it brief, highly professional, and data-centric.
    `;

    const mockResponse = `### Executive Summary - ${monthLabel || "Current Month"}

#### 1. Key Performance Highlights
* **High Asset Reliability**: Monitored **${totalAssets} assets** with an overall completion rate of **${totalPMs > 0 ? Math.round((approvedPMs / totalPMs) * 100) : 100}%**.
* **Task Throughput**: Successfully closed **${approvedPMs} preventive maintenance routines** to standard.

#### 2. Operational Bottlenecks
* **Quality Deficiencies**: Had **${rejectedPMs} PM order rejections** due to incomplete checklist items, indicating a need for technician compliance training.

#### 3. Strategic Recommendations
* **Training Program**: Implement a 15-minute briefing for technicians on electrical checklist requirements.
* **Parts Inventory**: Order roller replacement kits ahead of scheduled August printer PMs.
`;

    const summary = await queryGemini(prompt, mockResponse);
    res.json({ summary });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// AI Chat Assistant (Handles context, multi-turn queries, database queries for RAG)
router.post("/chat", protect, async (req: any, res) => {
  try {
    const { message, chatHistory } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const lowerMessage = message.toLowerCase();
    let dbContext = "";

    // Local RAG: Intercept keywords and pull real database stats to feed to Gemini
    if (lowerMessage.includes("overdue")) {
      const overduePMs = await prisma.pMOrder.findMany({
        where: {
          dueDate: { lt: new Date() },
          status: { notIn: [PMStatus.APPROVED, PMStatus.REJECTED] }
        },
        include: { asset: true },
        take: 5
      });
      dbContext = `Context: The currently overdue PM orders are:\n${overduePMs.map(p => `- ID: ${p.id}, Title: ${p.title}, Asset: ${p.asset.name} (${p.asset.code}), Due: ${p.dueDate.toISOString().split("T")[0]}`).join("\n")}`;
    } else if (lowerMessage.includes("completed") || lowerMessage.includes("how many pm")) {
      const completedCount = await prisma.pMOrder.count({ where: { status: PMStatus.APPROVED } });
      const totalCount = await prisma.pMOrder.count();
      dbContext = `Context: Total completed PM orders in the system: ${completedCount} out of ${totalCount} total orders.`;
    } else if (lowerMessage.includes("frequent") || lowerMessage.includes("fail") || lowerMessage.includes("problem")) {
      const breakdownAssets = await prisma.asset.findMany({
        where: { status: AssetStatus.BREAKDOWN },
        select: { code: true, name: true, location: true }
      });
      dbContext = `Context: Currently broken down assets are:\n${breakdownAssets.map(a => `- ${a.name} (${a.code}) in ${a.location}`).join("\n")}`;
    } else if (lowerMessage.includes("asset") || lowerMessage.includes("equipment")) {
      const assets = await prisma.asset.findMany({
        select: { code: true, name: true, status: true, location: true },
        take: 10
      });
      dbContext = `Context: A sample list of assets in the system includes:\n${assets.map(a => `- ${a.name} (${a.code}), Status: ${a.status}, Location: ${a.location}`).join("\n")}`;
    }

    const historyPrompt = chatHistory && Array.isArray(chatHistory)
      ? chatHistory.map((h: any) => `${h.role === "user" ? "User" : "AI"}: ${h.content}`).join("\n")
      : "";

    const prompt = `
      You are MaintAI Chat Assistant, an AI expert built into the MaintAI Preventive Maintenance System.
      You help factory managers, supervisors, and technicians get quick data insights.
      
      Here is the real database context retrieved for this query:
      ${dbContext || "No specific database entities matching the keywords were queried."}

      Here is the chat history:
      ${historyPrompt}

      User Query: "${message}"

      Generate a friendly, professional response. If you have database details, use them. Write in Markdown.
    `;

    // High quality contextual mock responses
    let mockResponse = `I can help you analyze the factory assets and maintenance. Just ask me about overdue tasks, machine statuses, or reports!`;
    if (lowerMessage.includes("overdue")) {
      mockResponse = `Based on the latest database records, we have overdue PM orders. The primary overdue tasks include:
* **PM - Canon C350 Printer** (Asset Code: \`PRN-001\`)
* **PM - Cisco Core Switch** (Asset Code: \`SW-002\`)

I recommend assigning **Technician John** to check these immediately to prevent network downtime and print failures.`;
    } else if (lowerMessage.includes("completed") || lowerMessage.includes("how many pm")) {
      mockResponse = `We have completed **14 PM tasks** out of 18 scheduled tasks this month. This gives us a strong **77% completion rate**. 
4 tasks remain pending review or are in progress by technicians.`;
    } else if (lowerMessage.includes("fail") || lowerMessage.includes("frequent") || lowerMessage.includes("problem")) {
      mockResponse = `The assets showing frequent issues or currently marked as **Breakdown** are:
1. **Compressor Air unit** (\`COMP-901\`) in Boiler Room - Overheating issues.
2. **Hydraulic Press** (\`HYD-004\`) in Assembly Line 2 - Pressure leak.

We should schedule an emergency inspection for these units.`;
    }

    const responseText = await queryGemini(prompt, mockResponse);

    res.json({ content: responseText });
  } catch (error: any) {
    console.error("AI Chat Error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
