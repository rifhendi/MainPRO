import { PrismaClient, Role, AssetStatus, PMStatus, PMFrequency } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding PostgreSQL database...");

  // 1. Delete all existing records
  await prisma.auditLog.deleteMany();
  await prisma.pMOrder.deleteMany();
  await prisma.pMSchedule.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.checklistTemplate.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  // 2. Hash passwords
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash("password123", salt);

  // 3. Create Users
  const superadmin = await prisma.user.create({
    data: {
      email: "superadmin@maint.ai",
      password: passwordHash,
      name: "Super Admin User",
      role: Role.SUPER_ADMIN,
      department: "Management",
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: "admin@maint.ai",
      password: passwordHash,
      name: "Admin User",
      role: Role.ADMIN,
      department: "Administration",
    },
  });

  const supervisor = await prisma.user.create({
    data: {
      email: "supervisor@maint.ai",
      password: passwordHash,
      name: "Supervisor User",
      role: Role.SUPERVISOR,
      department: "Production",
    },
  });

  const technician = await prisma.user.create({
    data: {
      email: "technician@maint.ai",
      password: passwordHash,
      name: "Technician User",
      role: Role.TECHNICIAN,
      department: "Maintenance",
    },
  });

  const viewer = await prisma.user.create({
    data: {
      email: "viewer@maint.ai",
      password: passwordHash,
      name: "Viewer User",
      role: Role.VIEWER,
      department: "Engineering",
    },
  });

  console.log("Users seeded successfully!");

  // 4. Create Checklist Templates
  await prisma.checklistTemplate.create({
    data: {
      category: "Printer",
      items: ["Clean Roller", "Test Print", "Check Cable", "Clean Body"],
    },
  });

  await prisma.checklistTemplate.create({
    data: {
      category: "Switch",
      items: ["Check Power", "Check Fan", "Check Temperature", "Check Ports"],
    },
  });

  await prisma.checklistTemplate.create({
    data: {
      category: "HVAC",
      items: ["Clean Filter", "Check Gas Pressure", "Check Fan Noise", "Check Thermostat"],
    },
  });

  console.log("Checklist templates seeded!");

  // 5. Create Settings
  await prisma.setting.create({
    data: {
      id: "default",
      companyName: "MaintAI Industrial Solutions",
      workingDays: [1, 2, 3, 4, 5],
      holidayCalendar: ["2026-12-25", "2026-01-01"],
    },
  });

  // 6. Create Assets
  const printer = await prisma.asset.create({
    data: {
      code: "PRN-001",
      name: "Canon ImageRUNNER C350i",
      category: "Printer",
      brand: "Canon",
      model: "C350i",
      serialNumber: "CN-89472A",
      location: "Office Room 3B",
      department: "Administration",
      picId: admin.id,
      purchaseDate: new Date("2025-01-15"),
      warrantyMonths: 24,
      status: AssetStatus.OPERATIONAL,
      qrCode: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=PRN-001",
    },
  });

  const ethernetSwitch = await prisma.asset.create({
    data: {
      code: "SW-002",
      name: "Cisco Catalyst 9300 24P",
      category: "Switch",
      brand: "Cisco",
      model: "9300-24P",
      serialNumber: "CS-92847B",
      location: "Main IT Server Room",
      department: "IT Infrastructure",
      picId: superadmin.id,
      purchaseDate: new Date("2024-06-10"),
      warrantyMonths: 36,
      status: AssetStatus.OPERATIONAL,
      qrCode: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=SW-002",
    },
  });

  const compressor = await prisma.asset.create({
    data: {
      code: "COMP-901",
      name: "Air Compressor 10HP",
      category: "HVAC",
      brand: "Atlas Copco",
      model: "GX7",
      serialNumber: "AC-192847",
      location: "Utility Room 1",
      department: "Production",
      picId: supervisor.id,
      purchaseDate: new Date("2023-03-20"),
      warrantyMonths: 12,
      status: AssetStatus.BREAKDOWN,
      qrCode: "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=COMP-901",
    },
  });

  console.log("Assets seeded!");

  // 7. Create PM Schedules
  const printerSchedule = await prisma.pMSchedule.create({
    data: {
      assetId: printer.id,
      frequency: PMFrequency.MONTHLY,
      startDate: new Date("2026-07-01"),
      nextDueDate: new Date("2026-08-01"),
      active: true,
    },
  });

  const switchSchedule = await prisma.pMSchedule.create({
    data: {
      assetId: ethernetSwitch.id,
      frequency: PMFrequency.QUARTERLY,
      startDate: new Date("2026-07-01"),
      nextDueDate: new Date("2026-10-01"),
      active: true,
    },
  });

  // 8. Create PM Orders (History and Active)
  // Complete Order
  await prisma.pMOrder.create({
    data: {
      scheduleId: printerSchedule.id,
      assetId: printer.id,
      title: "PM - Canon ImageRUNNER C350i (Monthly)",
      description: "Perform scheduled roller cleanup and diagnostic print.",
      dueDate: new Date("2026-07-01"),
      completedDate: new Date("2026-07-02"),
      status: PMStatus.APPROVED,
      technicianId: technician.id,
      checklistData: [
        { task: "Clean Roller", checked: true },
        { task: "Test Print", checked: true },
        { task: "Check Cable", checked: true },
        { task: "Clean Body", checked: true },
      ],
      beforePhotos: ["https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?w=200"],
      afterPhotos: ["https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?w=200"],
      technicianNotes: "Roller was dusty but clean. Test print looks sharp.",
      remarks: "Approved. Great job.",
      reviewerId: supervisor.id,
      reviewDate: new Date("2026-07-02"),
    },
  });

  // Pending Approval Order
  await prisma.pMOrder.create({
    data: {
      scheduleId: switchSchedule.id,
      assetId: ethernetSwitch.id,
      title: "PM - Cisco Catalyst 9300 24P (Quarterly)",
      description: "Inspect network ports and fans.",
      dueDate: new Date("2026-07-05"),
      status: PMStatus.PENDING_APPROVAL,
      technicianId: technician.id,
      checklistData: [
        { task: "Check Power", checked: true },
        { task: "Check Fan", checked: true },
        { task: "Check Temperature", checked: true },
        { task: "Check Ports", checked: false },
      ],
      beforePhotos: [],
      afterPhotos: [],
      technicianNotes: "Fan noise is within limits. Temp looks fine. Unable to test all ports due to high network traffic.",
    },
  });

  // Overdue Order
  await prisma.pMOrder.create({
    data: {
      assetId: compressor.id,
      title: "PM - Air Compressor 10HP (Urgent)",
      description: "Check belt and inspect system leaks.",
      dueDate: new Date("2026-07-20"),
      status: PMStatus.SCHEDULED,
      checklistData: [
        { task: "Clean Filter", checked: false },
        { task: "Check Gas Pressure", checked: false },
        { task: "Check Fan Noise", checked: false },
        { task: "Check Thermostat", checked: false },
      ],
      beforePhotos: [],
      afterPhotos: [],
    },
  });

  console.log("Database seeded successfully!");
}

main()
  .catch((e) => {
    console.error("Error in seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
