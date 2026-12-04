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

export interface PriorityBreakdown {
  urgencyScore: number;
  volumeScore: number;
  daysUntilDue: number;
  reason: string;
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

const formatDueLabel = (daysUntilDue: number): string => {
  if (daysUntilDue < 0) return `overdue by ${Math.abs(daysUntilDue)}d`;
  if (daysUntilDue === 0) return "due today";
  return `due in ${daysUntilDue}d`;
};

const computeComponents = ({
  quantity,
  dueDate,
  status,
  now = new Date(),
}: PriorityInput) => {
  const dueUtc = startOfUtcDay(dueDate);
  const todayUtc = startOfUtcDay(now);
  const daysUntilDue = Math.round((dueUtc - todayUtc) / MS_PER_DAY);
  const isCompleted =
    status === "Completed" || status === OrderStatus.COMPLETED;

  if (isCompleted) {
    return {
      isCompleted: true,
      daysUntilDue,
      urgencyScore: 0,
      volumeScore: 0,
    };
  }

  return {
    isCompleted: false,
    daysUntilDue,
    urgencyScore: Number(getUrgencyScore(daysUntilDue).toFixed(2)),
    volumeScore: Number(getVolumeScore(quantity).toFixed(2)),
  };
};

export const calculatePriority = (input: PriorityInput): PriorityResult => {
  const { isCompleted, urgencyScore, volumeScore } = computeComponents(input);
  if (isCompleted) {
    return { score: 0, level: PriorityLevel.LOW };
  }

  const score = Number(
    Math.min(100, Math.max(0, urgencyScore + volumeScore)).toFixed(2),
  );

  return {
    score,
    level: toPriorityLevel(score),
  };
};

export const getPriorityBreakdown = (
  input: PriorityInput,
): PriorityBreakdown => {
  const { isCompleted, daysUntilDue, urgencyScore, volumeScore } =
    computeComponents(input);

  if (isCompleted) {
    return {
      urgencyScore: 0,
      volumeScore: 0,
      daysUntilDue,
      reason: "Score reset to 0 (order completed)",
    };
  }

  const dueLabel = formatDueLabel(daysUntilDue);
  const qtyText = Math.max(1, input.quantity).toLocaleString("en-US");

  return {
    urgencyScore,
    volumeScore,
    daysUntilDue,
    reason: `Urgency ${urgencyScore}/65 (${dueLabel}) + Volume ${volumeScore.toFixed(1)}/35 (${qtyText} units)`,
  };
};
