import { prisma } from "../index";

export const logAudit = async (params: {
  userId?: string;
  userEmail?: string;
  action: string;
  target: string;
  details: string;
  ipAddress?: string;
}) => {
  try {
    const log = await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        userEmail: params.userEmail || null,
        action: params.action,
        target: params.target,
        details: params.details,
        ipAddress: params.ipAddress || null,
      },
    });
    return log;
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
};
