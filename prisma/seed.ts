import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import {
  OrderStatus,
  Prisma,
  PrismaClient,
  UserRole,
} from "../src/generated/prisma/client.js";
import { calculatePriority } from "../src/utils/priorityScore.js";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

// ==========================================
// USERS
// ==========================================

const seedUsers = [
  {
    name: "Alex Chen",
    email: "manager@sudu.ai",
    password: "Manager123!",
    role: UserRole.MANAGER,
  },
  {
    name: "Michael Wong",
    email: "operator@sudu.ai",
    password: "Operator123!",
    role: UserRole.OPERATOR,
  },
] as const;

// ==========================================
// PRODUCTION ORDERS
// ==========================================

const seedOrders = [
  {
    orderCode: "PO-2026-0001",
    productName: "CNC Machined Aluminum Housing",
    quantity: 1200,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-05",
    notes: "Automotive assembly order",
  },
  {
    orderCode: "PO-2026-0002",
    productName: "Industrial IoT Sensor Module",
    quantity: 500,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-10",
    notes: "Smart factory order",
  },
  {
    orderCode: "PO-2026-0003",
    productName: "Precision Servo Gearbox",
    quantity: 250,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-12-01",
    notes: "Completed and passed QA",
  },
  {
    orderCode: "PO-2026-0004",
    productName: "Stainless Steel Valve Assembly",
    quantity: 800,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-08",
    notes: "Industrial equipment production",
  },
  {
    orderCode: "PO-2026-0005",
    productName: "Hydraulic Pump Housing",
    quantity: 350,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-15",
    notes: "Hydraulic system component",
  },
  {
    orderCode: "PO-2026-0006",
    productName: "Automotive Brake Disc",
    quantity: 2000,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-06",
    notes: "Automotive OEM production batch",
  },
  {
    orderCode: "PO-2026-0007",
    productName: "Industrial Control Panel",
    quantity: 150,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-11-28",
    notes: "Electrical control panel assembly",
  },
  {
    orderCode: "PO-2026-0008",
    productName: "Aluminum Extrusion Frame",
    quantity: 900,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-18",
    notes: "Factory automation equipment",
  },
  {
    orderCode: "PO-2026-0009",
    productName: "Stainless Steel Fasteners",
    quantity: 5000,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-04",
    notes: "Bulk fastener manufacturing",
  },
  {
    orderCode: "PO-2026-0010",
    productName: "Electric Motor Mounting Bracket",
    quantity: 750,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-12-02",
    notes: "Electric motor assembly components",
  },
  {
    orderCode: "PO-2026-0011",
    productName: "Precision Bearing Assembly",
    quantity: 600,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-20",
    notes: "Precision mechanical components",
  },
  {
    orderCode: "PO-2026-0012",
    productName: "CNC Steel Drive Shaft",
    quantity: 400,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-07",
    notes: "Machining and surface finishing required",
  },
  {
    orderCode: "PO-2026-0013",
    productName: "PCB Controller Board",
    quantity: 300,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-11-30",
    notes: "Electronics assembly completed",
  },
  {
    orderCode: "PO-2026-0014",
    productName: "Industrial Cooling Fan",
    quantity: 1100,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-22",
    notes: "Cooling system component production",
  },
  {
    orderCode: "PO-2026-0015",
    productName: "Robotic Arm Joint Assembly",
    quantity: 180,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-03",
    notes: "Robotics production priority batch",
  },
  {
    orderCode: "PO-2026-0016",
    productName: "Copper Electrical Connector",
    quantity: 3500,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-25",
    notes: "Electrical connection components",
  },
  {
    orderCode: "PO-2026-0017",
    productName: "Hydraulic Cylinder Piston",
    quantity: 450,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-11-25",
    notes: "Completed hydraulic components",
  },
  {
    orderCode: "PO-2026-0018",
    productName: "Automotive Transmission Gear",
    quantity: 700,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-09",
    notes: "Transmission assembly production",
  },
  {
    orderCode: "PO-2026-0019",
    productName: "Industrial Pressure Sensor",
    quantity: 280,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-12",
    notes: "Pressure monitoring equipment",
  },
  {
    orderCode: "PO-2026-0020",
    productName: "Aluminum Heat Sink",
    quantity: 1600,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-12-01",
    notes: "Thermal management components",
  },
  {
    orderCode: "PO-2026-0021",
    productName: "Precision CNC Gear",
    quantity: 320,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-11",
    notes: "High precision gear machining",
  },
  {
    orderCode: "PO-2026-0022",
    productName: "Industrial Safety Enclosure",
    quantity: 220,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-28",
    notes: "Safety enclosure manufacturing",
  },
  {
    orderCode: "PO-2026-0023",
    productName: "Electric Vehicle Battery Bracket",
    quantity: 1300,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-05",
    notes: "EV battery assembly component",
  },
  {
    orderCode: "PO-2026-0024",
    productName: "Stainless Steel Pipe Fitting",
    quantity: 2400,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-11-29",
    notes: "Pipe fitting production completed",
  },
  {
    orderCode: "PO-2026-0025",
    productName: "Servo Motor Controller",
    quantity: 200,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-30",
    notes: "Industrial automation electronics",
  },
  {
    orderCode: "PO-2026-0026",
    productName: "CNC Machined Brass Connector",
    quantity: 1800,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-02",
    notes: "Precision brass machining",
  },
  {
    orderCode: "PO-2026-0027",
    productName: "Industrial Conveyor Roller",
    quantity: 550,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-14",
    notes: "Material handling equipment",
  },
  {
    orderCode: "PO-2026-0028",
    productName: "Automotive Engine Mount",
    quantity: 950,
    status: OrderStatus.COMPLETED,
    dueDate: "2026-12-01",
    notes: "Engine mounting components",
  },
  {
    orderCode: "PO-2026-0029",
    productName: "Industrial Pneumatic Valve",
    quantity: 680,
    status: OrderStatus.IN_PROGRESS,
    dueDate: "2026-12-06",
    notes: "Pneumatic control system",
  },
  {
    orderCode: "PO-2026-0030",
    productName: "Robotic Sensor Housing",
    quantity: 420,
    status: OrderStatus.PENDING,
    dueDate: "2026-12-19",
    notes: "Robotic sensor enclosure production",
  },
] as const;

// ==========================================
// SEED EXECUTION
// ==========================================

async function main() {
  console.log("Starting database seed...\n");

  // 1. Seed users
  const users = new Map<string, number>();

  for (const user of seedUsers) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    const result = await prisma.user.upsert({
      where: {
        email: user.email,
      },
      update: {
        name: user.name,
        role: user.role,
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
      },
    });

    users.set(user.email, result.id);

    console.log(`User seeded: ${user.email}`);
  }

  // 2. Get manager ID
  const managerId = users.get("manager@sudu.ai");

  if (!managerId) {
    throw new Error("Manager user not found.");
  }

  // 3. Seed production orders
  for (const [index, order] of seedOrders.entries()) {
    const dueDate = new Date(`${order.dueDate}T00:00:00.000Z`);

    const priority = calculatePriority({
      quantity: order.quantity,
      dueDate,
      status: order.status,
    });

    await prisma.productionOrder.upsert({
      where: {
        orderCode: order.orderCode,
      },
      update: {
        productName: order.productName,
        quantity: order.quantity,
        status: order.status,
        dueDate,
        priorityScore: new Prisma.Decimal(priority.score.toFixed(2)),
        priorityLevel: priority.level,
        notes: order.notes,
        createdById: managerId,
      },
      create: {
        orderCode: order.orderCode,
        productName: order.productName,
        quantity: order.quantity,
        status: order.status,
        dueDate,
        priorityScore: new Prisma.Decimal(priority.score.toFixed(2)),
        priorityLevel: priority.level,
        notes: order.notes,
        createdById: managerId,
      },
    });

    console.log(
      `Order ${index + 1}/${seedOrders.length}: ${order.orderCode} seeded`,
    );
  }

  console.log("\n=================================");
  console.log("Database seed completed!");
  console.log(`Users: ${seedUsers.length}`);
  console.log(`Production Orders: ${seedOrders.length}`);
  console.log("=================================");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
