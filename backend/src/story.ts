export const STORY_SCHEMA_VERSION = 1;
export const LOCAL_AUTHOR_EMAIL = "local@uwu.novels";
export const LOCAL_AUTHOR_USERNAME = "local-author";

export type StoryPoint = {
  x: number;
  y: number;
};

export type NarrationBlock = {
  id: string;
  type: "narration";
  text: string;
};

export type DialogueBlock = {
  id: string;
  type: "dialogue";
  speaker: string;
  text: string;
};

export type StoryBlock = NarrationBlock | DialogueBlock;

export type StoryChoice = {
  id: string;
  text: string;
  targetNodeId: string | null;
};

export type StoryNode = {
  id: string;
  title: string;
  order: number;
  position: StoryPoint;
  blocks: StoryBlock[];
  choices: StoryChoice[];
  nextNodeId: string | null;
};

export type StoryDocument = {
  schemaVersion: typeof STORY_SCHEMA_VERSION;
  projectId: string;
  title: string;
  description: string | null;
  startNodeId: string;
  nodes: StoryNode[];
};

export type SceneBlocksPayload = {
  schemaVersion: typeof STORY_SCHEMA_VERSION;
  position: StoryPoint;
  isStart: boolean;
  blocks: StoryBlock[];
  choices: StoryChoice[];
  nextNodeId: string | null;
};

export type StoredScene = {
  id: string;
  name: string;
  order: number;
  blocks: unknown;
};

export type StoredProject = {
  id: string;
  title: string;
  description: string | null;
  updatedAt: string;
  scenes: StoredScene[];
};

export type ProjectSummary = {
  id: string;
  title: string;
  description: string | null;
  updatedAt: string;
  sceneCount: number;
};

export function newId(): string {
  return crypto.randomUUID();
}

export function createDefaultStory(
  projectId: string,
  title: string,
  description: string | null,
): StoryDocument {
  const startId = newId();
  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    projectId,
    title,
    description,
    startNodeId: startId,
    nodes: [
      {
        id: startId,
        title: "Opening",
        order: 0,
        position: { x: 80, y: 80 },
        blocks: [
          {
            id: newId(),
            type: "narration",
            text: "The story begins.",
          },
        ],
        choices: [],
        nextNodeId: null,
      },
    ],
  };
}

export function nodeToScenePayload(node: StoryNode, startNodeId: string): SceneBlocksPayload {
  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    position: node.position,
    isStart: node.id === startNodeId,
    blocks: node.blocks,
    choices: node.choices,
    nextNodeId: node.nextNodeId,
  };
}

export function scenesToStory(project: StoredProject): StoryDocument {
  const scenes = [...project.scenes].sort((a, b) => a.order - b.order);
  const nodes = scenes.map((scene, index) => sceneToNode(scene, index));
  const start =
    scenes.find((scene) => readPayload(scene.blocks, scene.order).isStart) ?? scenes[0];
  const fallback = createDefaultStory(project.id, project.title, project.description);

  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    projectId: project.id,
    title: project.title,
    description: project.description,
    startNodeId: start?.id ?? fallback.startNodeId,
    nodes: nodes.length > 0 ? nodes : fallback.nodes,
  };
}

export function summarizeProject(project: StoredProject): ProjectSummary {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    updatedAt: project.updatedAt,
    sceneCount: project.scenes.length,
  };
}

export function validateStory(value: unknown): { story: StoryDocument } | { error: string } {
  if (!isRecord(value)) {
    return { error: "Story must be a JSON object." };
  }
  if (value.schemaVersion !== STORY_SCHEMA_VERSION) {
    return { error: "schemaVersion must be 1." };
  }
  if (typeof value.projectId !== "string" || value.projectId.length === 0) {
    return { error: "projectId is required." };
  }
  if (typeof value.title !== "string") {
    return { error: "title must be a string." };
  }
  if (!(value.description === null || typeof value.description === "string")) {
    return { error: "description must be a string or null." };
  }
  if (typeof value.startNodeId !== "string" || value.startNodeId.length === 0) {
    return { error: "startNodeId is required." };
  }
  if (!Array.isArray(value.nodes) || value.nodes.length === 0) {
    return { error: "nodes must be a non-empty array." };
  }

  const nodes: StoryNode[] = [];
  const ids = new Set<string>();

  for (const rawNode of value.nodes) {
    const parsed = parseNode(rawNode);
    if ("error" in parsed) {
      return parsed;
    }
    if (ids.has(parsed.node.id)) {
      return { error: `Duplicate node id: ${parsed.node.id}` };
    }
    ids.add(parsed.node.id);
    nodes.push(parsed.node);
  }

  if (!ids.has(value.startNodeId)) {
    return { error: "startNodeId must match a node id." };
  }

  for (const node of nodes) {
    if (node.nextNodeId && !ids.has(node.nextNodeId)) {
      return { error: `Node ${node.id} has an unknown nextNodeId.` };
    }
    for (const choice of node.choices) {
      if (choice.targetNodeId && !ids.has(choice.targetNodeId)) {
        return { error: `Choice ${choice.id} has an unknown targetNodeId.` };
      }
    }
  }

  return {
    story: {
      schemaVersion: STORY_SCHEMA_VERSION,
      projectId: value.projectId,
      title: value.title,
      description: value.description,
      startNodeId: value.startNodeId,
      nodes,
    },
  };
}

function sceneToNode(scene: StoredScene, index: number): StoryNode {
  const payload = readPayload(scene.blocks, index);
  return {
    id: scene.id,
    title: scene.name,
    order: scene.order,
    position: payload.position,
    blocks: payload.blocks,
    choices: payload.choices,
    nextNodeId: payload.nextNodeId,
  };
}

function readPayload(raw: unknown, index: number): SceneBlocksPayload {
  if (Array.isArray(raw)) {
    return {
      schemaVersion: STORY_SCHEMA_VERSION,
      position: { x: 80, y: 80 + index * 160 },
      isStart: index === 0,
      blocks: raw.filter(isStoryBlock),
      choices: [],
      nextNodeId: null,
    };
  }

  if (!isRecord(raw)) {
    return emptyPayload(index);
  }

  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    position: parsePoint(raw.position) ?? { x: 80, y: 80 + index * 160 },
    isStart: raw.isStart === true,
    blocks: Array.isArray(raw.blocks) ? raw.blocks.filter(isStoryBlock) : [],
    choices: Array.isArray(raw.choices) ? raw.choices.flatMap(parseChoice) : [],
    nextNodeId: typeof raw.nextNodeId === "string" ? raw.nextNodeId : null,
  };
}

function emptyPayload(index: number): SceneBlocksPayload {
  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    position: { x: 80, y: 80 + index * 160 },
    isStart: index === 0,
    blocks: [],
    choices: [],
    nextNodeId: null,
  };
}

function parseNode(value: unknown): { node: StoryNode } | { error: string } {
  if (!isRecord(value)) {
    return { error: "Each node must be an object." };
  }
  if (typeof value.id !== "string" || value.id.length === 0) {
    return { error: "Each node needs an id." };
  }
  if (typeof value.title !== "string") {
    return { error: `Node ${value.id} needs a title.` };
  }
  if (typeof value.order !== "number" || !Number.isInteger(value.order)) {
    return { error: `Node ${value.id} needs an integer order.` };
  }
  const position = parsePoint(value.position);
  if (!position) {
    return { error: `Node ${value.id} needs a position.` };
  }
  if (!Array.isArray(value.blocks) || !value.blocks.every(isStoryBlock)) {
    return { error: `Node ${value.id} has invalid blocks.` };
  }
  if (!Array.isArray(value.choices)) {
    return { error: `Node ${value.id} needs a choices array.` };
  }
  const choices: StoryChoice[] = [];
  for (const rawChoice of value.choices) {
    const parsed = parseChoice(rawChoice);
    if (parsed.length === 0) {
      return { error: `Node ${value.id} has an invalid choice.` };
    }
    choices.push(parsed[0]!);
  }
  if (!(value.nextNodeId === null || typeof value.nextNodeId === "string")) {
    return { error: `Node ${value.id} nextNodeId must be a string or null.` };
  }

  return {
    node: {
      id: value.id,
      title: value.title,
      order: value.order,
      position,
      blocks: value.blocks,
      choices,
      nextNodeId: value.nextNodeId,
    },
  };
}

function parseChoice(value: unknown): StoryChoice[] {
  if (!isRecord(value)) {
    return [];
  }
  if (typeof value.id !== "string" || typeof value.text !== "string") {
    return [];
  }
  if (!(value.targetNodeId === null || typeof value.targetNodeId === "string")) {
    return [];
  }
  return [{ id: value.id, text: value.text, targetNodeId: value.targetNodeId }];
}

function parsePoint(value: unknown): StoryPoint | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.x !== "number" || typeof value.y !== "number") {
    return null;
  }
  return { x: value.x, y: value.y };
}

function isStoryBlock(value: unknown): value is StoryBlock {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value.id !== "string" || typeof value.text !== "string") {
    return false;
  }
  if (value.type === "narration") {
    return true;
  }
  return value.type === "dialogue" && typeof value.speaker === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
