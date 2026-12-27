import {
  STORY_SCHEMA_VERSION,
  type DialogueBlock,
  type NarrationBlock,
  type StoryBlock,
  type StoryChoice,
  type StoryDocument,
  type StoryNode,
} from "./types";

export function newId(): string {
  return crypto.randomUUID();
}

export function createNarrationBlock(text = ""): NarrationBlock {
  return { id: newId(), type: "narration", text };
}

export function createDialogueBlock(speaker = "", text = ""): DialogueBlock {
  return { id: newId(), type: "dialogue", speaker, text };
}

export function createChoice(text = "New choice"): StoryChoice {
  return { id: newId(), text, targetNodeId: null };
}

export function createStoryNode(partial?: Partial<StoryNode>): StoryNode {
  return {
    id: partial?.id ?? newId(),
    title: partial?.title ?? "New scene",
    order: partial?.order ?? 0,
    position: partial?.position ?? { x: 80, y: 80 },
    blocks: partial?.blocks ?? [createNarrationBlock("The story begins.")],
    choices: partial?.choices ?? [],
    nextNodeId: partial?.nextNodeId ?? null,
  };
}

export function createStoryDocument(
  projectId: string,
  title: string,
  description: string | null = null,
): StoryDocument {
  const start = createStoryNode({ title: "Opening", order: 0 });
  return {
    schemaVersion: STORY_SCHEMA_VERSION,
    projectId,
    title,
    description,
    startNodeId: start.id,
    nodes: [start],
  };
}

export function cloneStory(story: StoryDocument): StoryDocument {
  return structuredClone(story);
}

export function exportStoryJson(story: StoryDocument): string {
  return `${JSON.stringify(story, null, 2)}\n`;
}

export function downloadStoryJson(story: StoryDocument): void {
  const blob = new Blob([exportStoryJson(story)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeTitle = story.title.trim().replace(/[^\w.-]+/g, "-") || "story";
  link.href = url;
  link.download = `${safeTitle}.uwu-story.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function validateStory(story: StoryDocument): string[] {
  const errors: string[] = [];
  if (story.schemaVersion !== STORY_SCHEMA_VERSION) {
    errors.push("schemaVersion must be 1.");
  }
  if (!story.projectId) {
    errors.push("projectId is required.");
  }
  if (story.nodes.length === 0) {
    errors.push("A story needs at least one node.");
  }

  const ids = new Set<string>();
  for (const node of story.nodes) {
    if (!node.id) {
      errors.push("Every node needs an id.");
    } else if (ids.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
    } else {
      ids.add(node.id);
    }
  }

  if (!ids.has(story.startNodeId)) {
    errors.push("startNodeId must match a node id.");
  }

  for (const node of story.nodes) {
    if (node.nextNodeId && !ids.has(node.nextNodeId)) {
      errors.push(`Node ${node.id} has an unknown nextNodeId.`);
    }
    for (const choice of node.choices) {
      if (choice.targetNodeId && !ids.has(choice.targetNodeId)) {
        errors.push(`Choice ${choice.id} has an unknown targetNodeId.`);
      }
    }
    for (const block of node.blocks) {
      if (!isStoryBlock(block)) {
        errors.push(`Node ${node.id} has an invalid block.`);
      }
    }
  }

  return errors;
}

export function isStoryBlock(value: unknown): value is StoryBlock {
  if (!value || typeof value !== "object") {
    return false;
  }
  const block = value as Partial<StoryBlock>;
  if (typeof block.id !== "string" || typeof block.text !== "string") {
    return false;
  }
  if (block.type === "narration") {
    return true;
  }
  return block.type === "dialogue" && typeof (block as DialogueBlock).speaker === "string";
}

export function updateNode(
  story: StoryDocument,
  nodeId: string,
  updater: (node: StoryNode) => StoryNode,
): StoryDocument {
  return {
    ...story,
    nodes: story.nodes.map((node) => (node.id === nodeId ? updater(node) : node)),
  };
}

export function removeNode(story: StoryDocument, nodeId: string): StoryDocument {
  if (story.nodes.length <= 1) {
    return story;
  }
  const nodes = story.nodes
    .filter((node) => node.id !== nodeId)
    .map((node, index) => ({
      ...node,
      order: index,
      nextNodeId: node.nextNodeId === nodeId ? null : node.nextNodeId,
      choices: node.choices.map((choice) =>
        choice.targetNodeId === nodeId ? { ...choice, targetNodeId: null } : choice,
      ),
    }));
  const startNodeId = story.startNodeId === nodeId ? nodes[0]!.id : story.startNodeId;
  return { ...story, startNodeId, nodes };
}
