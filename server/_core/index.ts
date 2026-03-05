// =============================================================================
// server/_core/index.ts — Ponto de entrada do servidor Express + tRPC
// =============================================================================

// Carrega variáveis do .env em process.env
import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { getImovelCentroid } from "../car";

/** Verifica se uma porta TCP está livre (retorna Promise<boolean>). */
function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

/** Encontra a primeira porta disponível a partir de startPort (até startPort+19). */
async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Limite de payload maior para uploads (ex.: imagens)
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // Rotas OAuth (callback em /api/oauth/callback, etc.)
  registerOAuthRoutes(app);
  // API tRPC em /api/trpc (todas as procedures do appRouter)
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // API CAR: centroid do imóvel (para centralizar mapa ao filtrar)
  app.get("/api/car/centroid", async (req, res) => {
    const codImovel = req.query.cod_imovel as string;
    if (!codImovel?.trim()) {
      return res.status(400).json({ error: "cod_imovel obrigatório" });
    }
    const centroid = await getImovelCentroid(codImovel.trim());
    if (!centroid) {
      return res.status(404).json({ error: "Imóvel não encontrado" });
    }
    res.json(centroid);
  });
  // Dev: Vite com HMR; produção: arquivos estáticos do build
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
