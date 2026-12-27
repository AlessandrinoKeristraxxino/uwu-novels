export const STORY_SCHEMA_VERSION = 1;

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

export type ProjectSummary = {
  id: string;
  title: string;
  description: string | null;
  updatedAt: string;
  sceneCount: number;
};
