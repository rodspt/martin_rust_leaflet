// =============================================================================
// server/_core/manus-logs.ts — Handler para POST /__manus__/logs (debug collector)
// Aceita payloads grandes (100MB) e grava em arquivos .manus-logs/
// =============================================================================

import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "../..");
const LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6);

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) return;
    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > TRIM_TARGET_BYTES) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }
    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    /* ignore */
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;
  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);
  const lines = entries.map(
    (e) => `[${new Date().toISOString()}] ${JSON.stringify(e)}`
  );
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

export function handleManusLogs(req: Request, res: Response) {
  const payload = req.body as {
    consoleLogs?: unknown[];
    networkRequests?: unknown[];
    sessionEvents?: unknown[];
  };
  if (!payload || typeof payload !== "object") {
    res.status(400).json({ success: false, error: "Invalid payload" });
    return;
  }
  try {
    if (payload.consoleLogs?.length) {
      writeToLogFile("browserConsole", payload.consoleLogs);
    }
    if (payload.networkRequests?.length) {
      writeToLogFile("networkRequests", payload.networkRequests);
    }
    if (payload.sessionEvents?.length) {
      writeToLogFile("sessionReplay", payload.sessionEvents);
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: String(e) });
  }
}
