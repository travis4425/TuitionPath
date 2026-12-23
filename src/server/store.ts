import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SavedPlan } from "../core/types";

export class PlanStore {
  private readonly dataDir: string;
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, "plans.json");
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  list(): SavedPlan[] {
    if (!fs.existsSync(this.filePath)) {
      return [];
    }
    const raw = fs.readFileSync(this.filePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedPlan[]) : [];
  }

  add(plan: SavedPlan): SavedPlan[] {
    const next = [...this.list(), plan];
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
