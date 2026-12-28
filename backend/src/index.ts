// index.ts

import "dotenv/config";
import express, { type Express, type Request, type Response } from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createProjectStore } from "./projectStore.js";
import { createProjectsRouter } from "./routes/projects.js";

const app: Express = express();
const port = 3001;
const serverDirectory = dirname(fileURLToPath(import.meta.url));
const websiteDirectory = join(serverDirectory, "../../dist");

const store = await createProjectStore();

app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, storage: store.kind });
});

app.use("/api", createProjectsRouter(store));

app.use(express.static(websiteDirectory));

app.get("/{*path}", (req: Request, res: Response) => {
    if (req.path.startsWith("/api")) {
        res.status(404).json({ error: "Not found." });
        return;
    }
    res.sendFile(join(websiteDirectory, "index.html"));
});

app.listen(port, (error?: Error) => {
    if (error) {
        console.error(`Could not listen on port ${port}: ${error.message}`);
        process.exit(1);
    }
    console.log(`App listening on port ${port}`);
});
