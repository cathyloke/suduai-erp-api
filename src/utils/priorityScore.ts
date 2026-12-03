import { OrderStatus, PriorityLevel } from "../generated/prisma/client.js";
import type { OrderStatusLabel } from "./constants.js";

export interface PriorityInput {
  quantity: number;
  dueDate: string | Date;
  status?: OrderStatusLabel | OrderStatus;
  now?: Date;
}

export interface PriorityResult {
  score: number;
  level: PriorityLevel;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const startOfUtcDay = (input: string | Date): number => {
  const date =
    typeof input === "string"
      ? new Date(`${input.slice(0, 10)}T00:00:00.000Z`)
      : input;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const getUrgencyScore = (daysUntilDue: number): number => {
  if (daysUntilDue <= 0) return 65;
  if (daysUntilDue <= 2) return 58;
  if (daysUntilDue <= 5) return 48;
  if (daysUntilDue <= 10) return 36;
  if (daysUntilDue <= 20) return 24;
  if (daysUntilDue <= 30) return 14;
  return 8;
};

const getVolumeScore = (quantity: number): number => {
  const safeQty = Math.max(1, quantity);
  const raw = (Math.log10(safeQty) / 4) * 35;
  return Math.min(35, Math.max(0, raw));
};

const toPriorityLevel = (score: number): PriorityLevel => {
  if (score >= 80) return PriorityLevel.CRITICAL;
  if (score >= 60) return PriorityLevel.HIGH;
  if (score >= 35) return PriorityLevel.MEDIUM;
  return PriorityLevel.LOW;
};

export const calculatePriority = ({
  quantity,
  dueDate,
  status,
  now = new Date(),
}: PriorityInput): PriorityResult => {
  if (status === "Completed" || status === OrderStatus.COMPLETED) {
    return { score: 0, level: PriorityLevel.LOW };
  }

  const dueUtc = startOfUtcDay(dueDate);
  const todayUtc = startOfUtcDay(now);
  const daysUntilDue = Math.round((dueUtc - todayUtc) / MS_PER_DAY);

  const urgencyScore = getUrgencyScore(daysUntilDue);
  const volumeScore = getVolumeScore(quantity);
  const score = Number(
    Math.min(100, Math.max(0, urgencyScore + volumeScore)).toFixed(2),
  );

  return {
    score,
    level: toPriorityLevel(score),
  };
};
