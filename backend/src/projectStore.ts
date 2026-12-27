import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";
import {
  LOCAL_AUTHOR_EMAIL,
  LOCAL_AUTHOR_USERNAME,
  createDefaultStory,
  newId,
  nodeToScenePayload,
  scenesToStory,
  summarizeProject,
  type ProjectSummary,
  type StoredProject,
  type StoryDocument,
} from "./story.js";

type FileDatabase = {
  projects: StoredProject[];
};

export type ProjectStore = {
  kind: "prisma" | "file";
  listProjects: () => Promise<ProjectSummary[]>;
  createProject: (title: string, description: string | null) => Promise<StoryDocument>;
  getStory: (projectId: string) => Promise<StoryDocument | null>;
  saveStory: (story: StoryDocument) => Promise<StoryDocument | null>;
  deleteProject: (projectId: string) => Promise<boolean>;
};

const storeDirectory = join(dirname(fileURLToPath(import.meta.url)), "../data");
const storePath = join(storeDirectory, "projects.json");

export async function createProjectStore(): Promise<ProjectStore> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    try {
      const prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString: databaseUrl }),
      });
      await prisma.$connect();
      await ensureLocalAuthor(prisma);
      console.log("Story store: PostgreSQL via Prisma");
      return createPrismaStore(prisma);
    } catch (error) {
      console.warn("PostgreSQL is unavailable, falling back to the local file store.", error);
    }
  } else {
    console.log("DATABASE_URL is not set. Story store: local JSON file");
  }

  return createFileStore();
}

function createPrismaStore(prisma: PrismaClient): ProjectStore {
  return {
    kind: "prisma",
    async listProjects() {
      const projects = await prisma.project.findMany({
        include: { scenes: true },
        orderBy: { updatedAt: "desc" },
      });
      return projects.map((project) =>
        summarizeProject({
          id: project.id,
          title: project.title,
          description: project.description,
          updatedAt: project.updatedAt.toISOString(),
          scenes: project.scenes,
        }),
      );
    },
    async createProject(title, description) {
      const author = await ensureLocalAuthor(prisma);
      const projectId = newId();
      const story = createDefaultStory(projectId, title, description);
      await prisma.project.create({
        data: {
          id: projectId,
          title,
          description,
          authorId: author.id,
          scenes: {
            create: story.nodes.map((node) => ({
              id: node.id,
              name: node.title,
              order: node.order,
              blocks: nodeToScenePayload(node, story.startNodeId) as Prisma.InputJsonValue,
            })),
          },
        },
      });
      return story;
    },
    async getStory(projectId) {
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: true },
      });
      if (!project) {
        return null;
      }
      return scenesToStory({
        id: project.id,
        title: project.title,
        description: project.description,
        updatedAt: project.updatedAt.toISOString(),
        scenes: project.scenes,
      });
    },
    async saveStory(story) {
      const existing = await prisma.project.findUnique({
        where: { id: story.projectId },
        include: { scenes: true },
      });
      if (!existing) {
        return null;
      }

      const keepIds = story.nodes.map((node) => node.id);
      await prisma.$transaction(async (tx) => {
        await tx.project.update({
          where: { id: story.projectId },
          data: {
            title: story.title,
            description: story.description,
          },
        });
        await tx.scene.deleteMany({
          where: {
            projectId: story.projectId,
            id: { notIn: keepIds },
          },
        });
        for (const node of story.nodes) {
          const payload = nodeToScenePayload(node, story.startNodeId) as Prisma.InputJsonValue;
          await tx.scene.upsert({
            where: { id: node.id },
            create: {
              id: node.id,
              projectId: story.projectId,
              name: node.title,
              order: node.order,
              blocks: payload,
            },
            update: {
              name: node.title,
              order: node.order,
              blocks: payload,
            },
          });
        }
      });

      return this.getStory(story.projectId);
    },
    async deleteProject(projectId) {
      const existing = await prisma.project.findUnique({ where: { id: projectId } });
      if (!existing) {
        return false;
      }
      await prisma.project.delete({ where: { id: projectId } });
      return true;
    },
  };
}

async function ensureLocalAuthor(prisma: PrismaClient) {
  const existing = await prisma.user.findUnique({
    where: { email: LOCAL_AUTHOR_EMAIL },
  });
  if (existing) {
    return existing;
  }
  return prisma.user.create({
    data: {
      username: LOCAL_AUTHOR_USERNAME,
      email: LOCAL_AUTHOR_EMAIL,
    },
  });
}

function createFileStore(): ProjectStore {
  let writeQueue = Promise.resolve();

  async function readDatabase(): Promise<FileDatabase> {
    try {
      const raw = await readFile(storePath, "utf8");
      const parsed = JSON.parse(raw) as FileDatabase;
      return { projects: Array.isArray(parsed.projects) ? parsed.projects : [] };
    } catch {
      return { projects: [] };
    }
  }

  async function writeDatabase(database: FileDatabase): Promise<void> {
    await mkdir(storeDirectory, { recursive: true });
    await writeFile(storePath, `${JSON.stringify(database, null, 2)}\n`, "utf8");
  }

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const run = writeQueue.then(work, work);
    writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  return {
    kind: "file",
    async listProjects() {
      const database = await readDatabase();
      return [...database.projects]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(summarizeProject);
    },
    async createProject(title, description) {
      return enqueue(async () => {
        const database = await readDatabase();
        const projectId = newId();
        const story = createDefaultStory(projectId, title, description);
        database.projects.push(storyToStoredProject(story));
        await writeDatabase(database);
        return story;
      });
    },
    async getStory(projectId) {
      const database = await readDatabase();
      const project = database.projects.find((item) => item.id === projectId);
      return project ? scenesToStory(project) : null;
    },
    async saveStory(story) {
      return enqueue(async () => {
        const database = await readDatabase();
        const index = database.projects.findIndex((item) => item.id === story.projectId);
        if (index === -1) {
          return null;
        }
        database.projects[index] = storyToStoredProject(story);
        await writeDatabase(database);
        return scenesToStory(database.projects[index]!);
      });
    },
    async deleteProject(projectId) {
      return enqueue(async () => {
        const database = await readDatabase();
        const next = database.projects.filter((item) => item.id !== projectId);
        if (next.length === database.projects.length) {
          return false;
        }
        database.projects = next;
        await writeDatabase(database);
        return true;
      });
    },
  };
}

function storyToStoredProject(story: StoryDocument): StoredProject {
  return {
    id: story.projectId,
    title: story.title,
    description: story.description,
    updatedAt: new Date().toISOString(),
    scenes: story.nodes.map((node) => ({
      id: node.id,
      name: node.title,
      order: node.order,
      blocks: nodeToScenePayload(node, story.startNodeId),
    })),
  };
}
