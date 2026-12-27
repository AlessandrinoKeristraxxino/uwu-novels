import { Router, type Request, type Response } from "express";
import type { ProjectStore } from "../projectStore.js";
import { validateStory } from "../story.js";

export function createProjectsRouter(store: ProjectStore): Router {
  const router = Router();

  router.get("/projects", async (_req: Request, res: Response) => {
    const projects = await store.listProjects();
    res.json({ projects, storage: store.kind });
  });

  router.post("/projects", async (req: Request, res: Response) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      res.status(400).json({ error: "Title is required." });
      return;
    }
    const description =
      typeof req.body?.description === "string" ? req.body.description : null;
    const story = await store.createProject(title, description);
    res.status(201).json({ story, storage: store.kind });
  });

  router.get("/projects/:id", async (req: Request, res: Response) => {
    const story = await store.getStory(String(req.params.id));
    if (!story) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ story, storage: store.kind });
  });

  router.put("/projects/:id/story", async (req: Request, res: Response) => {
    const projectId = String(req.params.id);
    const parsed = validateStory(req.body?.story ?? req.body);
    if ("error" in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    if (parsed.story.projectId !== projectId) {
      res.status(400).json({ error: "Story projectId does not match the route." });
      return;
    }
    const saved = await store.saveStory(parsed.story);
    if (!saved) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ story: saved, storage: store.kind });
  });

  router.get("/projects/:id/export", async (req: Request, res: Response) => {
    const story = await store.getStory(String(req.params.id));
    if (!story) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.setHeader("Content-Disposition", `attachment; filename="${story.projectId}.uwu-story.json"`);
    res.json(story);
  });

  router.delete("/projects/:id", async (req: Request, res: Response) => {
    const deleted = await store.deleteProject(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.status(204).end();
  });

  return router;
}
