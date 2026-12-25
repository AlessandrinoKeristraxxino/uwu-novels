// index.ts

import express, { type Express, type Request, type Response } from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app: Express = express();
const port = 3001;
const serverDirectory = dirname(fileURLToPath(import.meta.url));
const websiteDirectory = join(serverDirectory, "../../dist");

app.use(express.static(websiteDirectory));

app.get("/{*path}", (_req: Request, res: Response) => {
    res.sendFile(join(websiteDirectory, "index.html"));
});

app.listen(port, () => {
    console.log(`App listening on port ${port}`);
});