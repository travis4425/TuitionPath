import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SavedPlan } from "../core/types.js";

export const MAX_PLANS_PER_SESSION = 20;

export class PlanLimitExceededError extends Error {
  constructor(maxPlans = MAX_PLANS_PER_SESSION) {
    super(`Maximum of ${maxPlans} saved plans per session reached.`);
    this.name = "PlanLimitExceededError";
  }
}

export class PlanStore {
  private readonly dataDir: string;
  private readonly filePath: string;
  private readonly maxPlans: number;

  constructor(dataDir: string, maxPlans = MAX_PLANS_PER_SESSION) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, "plans.json");
    this.maxPlans = maxPlans;
  }

  list(): SavedPlan[] {
    if (!fs.existsSync(this.filePath)) {
      return [];
    }
    const raw = fs.readFileSync(this.filePath, "utf8");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      if (err instanceof SyntaxError) {
        this.quarantineCorruptFile("invalid JSON");
        return [];
      }
      throw err;
    }

    if (!Array.isArray(parsed)) {
      this.quarantineCorruptFile("expected a JSON array");
      return [];
    }

    return parsed as SavedPlan[];
  }

  private quarantineCorruptFile(reason: string): void {
    const backupName = `plans.corrupt.${Date.now()}.${randomBytes(2).toString("hex")}.json`;
    const backupPath = path.join(this.dataDir, backupName);
    try {
      fs.renameSync(this.filePath, backupPath);
      console.warn(`PlanStore: backed up corrupt plans.json (${reason}) to ${backupName}`);
    } catch {
      console.warn(`PlanStore: corrupt plans.json (${reason}); returning empty list`);
    }
  }

  add(plan: SavedPlan): SavedPlan[] {
    const current = this.list();
    if (current.length >= this.maxPlans) {
      throw new PlanLimitExceededError(this.maxPlans);
    }
    const next = [...current, plan];
    this.writeAtomic(next);
    return next;
  }

  remove(id: string): boolean {
    const current = this.list();
    const next = current.filter((plan) => plan.id !== id);
    if (next.length === current.length) {
      return false;
    }
    this.writeAtomic(next);
    return true;
  }

  private writeAtomic(plans: SavedPlan[]): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmpName = `plans.${process.pid}.${Date.now()}.${randomBytes(4).toString("hex")}.tmp`;
    const tmpPath = path.join(this.dataDir, tmpName);
    const payload = JSON.stringify(plans, null, 2);

    try {
      fs.writeFileSync(tmpPath, payload, "utf8");
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch {
        // Ignore cleanup errors so the original write failure surfaces cleanly.
      }
      throw err;
    }
  }
}

export function createPlanStore(dataDir: string): PlanStore {
  return new PlanStore(dataDir);
}
