import { describe, expect, it } from "@jest/globals";
import { PriorityLevel } from "../src/generated/prisma/client.js";
import {
  calculatePriority,
  getPriorityBreakdown,
} from "../src/utils/priorityScore.js";

describe("calculatePriority", () => {
  const fixedNow = new Date("2026-12-02T00:00:00.000Z");

  it("assigns higher priority to orders with a closer due date", () => {
    const urgent = calculatePriority({
      quantity: 500,
      dueDate: "2026-12-03",
      status: "Pending",
      now: fixedNow,
    });

    const later = calculatePriority({
      quantity: 500,
      dueDate: "2026-12-28",
      status: "Pending",
      now: fixedNow,
    });

    expect(urgent.score).toBeGreaterThan(later.score);
  });

  it("assigns higher priority to orders with a larger quantity", () => {
    const largeBatch = calculatePriority({
      quantity: 5000,
      dueDate: "2026-12-08",
      status: "In Progress",
      now: fixedNow,
    });

    const smallBatch = calculatePriority({
      quantity: 20,
      dueDate: "2026-12-08",
      status: "In Progress",
      now: fixedNow,
    });

    expect(largeBatch.score).toBeGreaterThan(smallBatch.score);
  });

  it("marks overdue high-volume orders as CRITICAL", () => {
    const overdue = calculatePriority({
      quantity: 2000,
      dueDate: "2026-11-30",
      status: "In Progress",
      now: fixedNow,
    });

    expect(overdue.score).toBeGreaterThanOrEqual(80);
    expect(overdue.level).toBe(PriorityLevel.CRITICAL);
  });

  it("returns 0 and LOW priority for completed orders", () => {
    const completed = calculatePriority({
      quantity: 10000,
      dueDate: "2026-11-01",
      status: "Completed",
      now: fixedNow,
    });

    expect(completed).toEqual({
      score: 0,
      level: PriorityLevel.LOW,
    });
  });

  it("explains urgency and volume breakdown for active and completed orders", () => {
    const active = getPriorityBreakdown({
      quantity: 100,
      dueDate: "2026-12-05",
      status: "Pending",
      now: fixedNow,
    });

    expect(active).toEqual({
      urgencyScore: 48,
      volumeScore: 17.5,
      daysUntilDue: 3,
      reason: "Urgency 48/65 (due in 3d) + Volume 17.5/35 (100 units)",
    });

    const completed = getPriorityBreakdown({
      quantity: 100,
      dueDate: "2026-12-05",
      status: "Completed",
      now: fixedNow,
    });

    expect(completed.reason).toBe("Score reset to 0 (order completed)");
  });
});
