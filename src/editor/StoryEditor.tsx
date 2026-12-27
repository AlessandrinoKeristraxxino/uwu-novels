import { useCallback, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useNodesState,
  type Connection,
  type Edge,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { exportProjectStory, saveProjectStory } from "../api/projects";
import {
  createStoryNode,
  downloadStoryJson,
  exportStoryJson,
  removeNode,
  updateNode,
  validateStory,
} from "../story/story";
import type { StoryDocument, StoryNode } from "../story/types";
import { Inspector } from "./Inspector";
import { SceneNode, type SceneFlowNode } from "./SceneNode";
import "./editor.css";

const nodeTypes = { scene: SceneNode };

type StoryEditorProps = {
  initialStory: StoryDocument;
};

function toFlowNodes(story: StoryDocument, previous: SceneFlowNode[] = []): SceneFlowNode[] {
  const previousById = new Map(previous.map((node) => [node.id, node]));
  return story.nodes.map((node) => {
    const prior = previousById.get(node.id);
    return {
      id: node.id,
      type: "scene",
      position: node.position,
      selected: prior?.selected,
      measured: prior?.measured,
      data: {
        node,
        isStart: node.id === story.startNodeId,
      },
    };
  });
}

function toFlowEdges(story: StoryDocument): Edge[] {
  const edges: Edge[] = [];
  for (const node of story.nodes) {
    if (node.nextNodeId) {
      edges.push({
        id: `next:${node.id}`,
        source: node.id,
        sourceHandle: "next",
        target: node.nextNodeId,
        label: "Next",
      });
    }
    for (const choice of node.choices) {
      if (choice.targetNodeId) {
        edges.push({
          id: choice.id,
          source: node.id,
          sourceHandle: `choice:${choice.id}`,
          target: choice.targetNodeId,
          label: choice.text || "Choice",
        });
      }
    }
  }
  return edges;
}

export function StoryEditor({ initialStory }: StoryEditorProps) {
  const [story, setStory] = useState(initialStory);
  const [nodes, setNodes, onNodesStateChange] = useNodesState<SceneFlowNode>(
    toFlowNodes(initialStory),
  );
  const [selectedId, setSelectedId] = useState(initialStory.startNodeId);
  const [status, setStatus] = useState("Loaded");
  const [error, setError] = useState("");
  const [exportPreview, setExportPreview] = useState("");
  const [dirty, setDirty] = useState(false);

  const selectedNode = story.nodes.find((node) => node.id === selectedId) ?? null;
  const edges = useMemo(() => toFlowEdges(story), [story]);

  const applyStory = useCallback((next: StoryDocument, markUnsaved: boolean) => {
    setStory(next);
    setNodes((current) => toFlowNodes(next, current));
    if (markUnsaved) {
      setDirty(true);
      setStatus("Unsaved changes");
      setError("");
    }
  }, [setNodes]);

  const onNodesChange = useCallback<OnNodesChange<SceneFlowNode>>(
    (changes) => {
      onNodesStateChange(changes);
      let positionChanged = false;
      const removedIds: string[] = [];
      for (const change of changes) {
        if (change.type === "position" && change.position) {
          positionChanged = true;
        }
        if (change.type === "remove") {
          removedIds.push(change.id);
        }
      }
      if (!positionChanged && removedIds.length === 0) {
        return;
      }
      setStory((current) => {
        let next = current;
        for (const change of changes) {
          if (change.type === "position" && change.position) {
            next = updateNode(next, change.id, (node) => ({
              ...node,
              position: change.position!,
            }));
          }
        }
        for (const nodeId of removedIds) {
          next = removeNode(next, nodeId);
        }
        return next;
      });
      setDirty(true);
      setStatus("Unsaved changes");
    },
    [onNodesStateChange],
  );

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) {
      return;
    }
    setStory((current) => {
      const next = updateNode(current, connection.source, (node) => {
        if (connection.sourceHandle === "next") {
          return { ...node, nextNodeId: connection.target };
        }
        if (connection.sourceHandle?.startsWith("choice:")) {
          const choiceId = connection.sourceHandle.slice("choice:".length);
          return {
            ...node,
            choices: node.choices.map((choice) =>
              choice.id === choiceId
                ? { ...choice, targetNodeId: connection.target }
                : choice,
            ),
          };
        }
        return node;
      });
      setNodes((flowNodes) => toFlowNodes(next, flowNodes));
      return next;
    });
    setDirty(true);
    setStatus("Unsaved changes");
  }, [setNodes]);

  const onEdgesDelete = useCallback((deleted: Edge[]) => {
    setStory((current) => {
      let next = current;
      for (const edge of deleted) {
        next = updateNode(next, edge.source, (node) => {
          if (edge.sourceHandle === "next") {
            return { ...node, nextNodeId: null };
          }
          if (edge.sourceHandle?.startsWith("choice:")) {
            const choiceId = edge.sourceHandle.slice("choice:".length);
            return {
              ...node,
              choices: node.choices.map((choice) =>
                choice.id === choiceId ? { ...choice, targetNodeId: null } : choice,
              ),
            };
          }
          return node;
        });
      }
      setNodes((flowNodes) => toFlowNodes(next, flowNodes));
      return next;
    });
    setDirty(true);
    setStatus("Unsaved changes");
  }, [setNodes]);

  async function persistStory(nextStory: StoryDocument): Promise<StoryDocument> {
    const errors = validateStory(nextStory);
    if (errors.length > 0) {
      throw new Error(errors[0] ?? "Story is invalid.");
    }
    const saved = await saveProjectStory(nextStory);
    applyStory(saved, false);
    setDirty(false);
    setStatus("Saved");
    setError("");
    return saved;
  }

  async function handleSave() {
    try {
      await persistStory(story);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save failed.");
    }
  }

  async function handleExport() {
    try {
      const current = dirty ? await persistStory(story) : story;
      const exported = await exportProjectStory(current.projectId);
      setExportPreview(exportStoryJson(exported));
      downloadStoryJson(exported);
      setStatus("Exported JSON");
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Export failed.");
    }
  }

  function handleAddScene() {
    const node = createStoryNode({
      title: `Scene ${story.nodes.length + 1}`,
      order: story.nodes.length,
      position: {
        x: 80 + story.nodes.length * 320,
        y: 80 + (story.nodes.length % 2) * 40,
      },
      blocks: [],
    });
    applyStory({ ...story, nodes: [...story.nodes, node] }, true);
    setSelectedId(node.id);
  }

  function handleChangeNode(node: StoryNode) {
    applyStory(updateNode(story, node.id, () => node), true);
  }

  return (
    <section className="editor-shell">
      <header className="editor-toolbar">
        <div>
          <label className="editor-field editor-title-field">
            Project title
            <input
              value={story.title}
              onChange={(event) => applyStory({ ...story, title: event.target.value }, true)}
            />
          </label>
          <p className="editor-status">
            {status}
            {dirty ? " · not saved" : ""}
          </p>
        </div>
        <div className="editor-toolbar-actions">
          <button type="button" className="editor-secondary" onClick={handleAddScene}>
            Add scene
          </button>
          <button type="button" className="editor-primary" onClick={() => void handleSave()}>
            Save
          </button>
          <button type="button" className="editor-primary" onClick={() => void handleExport()}>
            Export JSON
          </button>
        </div>
      </header>

      {error && (
        <p className="editor-error" role="alert">
          {error}
        </p>
      )}

      <div className="editor-workspace">
        <div className="editor-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onConnect={onConnect}
            onEdgesDelete={onEdgesDelete}
            onNodeClick={(_event, node) => setSelectedId(node.id)}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
            style={{ width: "100%", height: "100%" }}
          >
            <Background />
            <MiniMap />
            <Controls />
          </ReactFlow>
        </div>
        <Inspector
          story={story}
          node={selectedNode}
          onChangeNode={handleChangeNode}
          onSetStart={(nodeId) => applyStory({ ...story, startNodeId: nodeId }, true)}
          onDeleteNode={(nodeId) => {
            const next = removeNode(story, nodeId);
            applyStory(next, true);
            setSelectedId(next.startNodeId);
          }}
        />
      </div>

      {exportPreview && (
        <section className="editor-export">
          <h2>Exported story JSON</h2>
          <pre>{exportPreview}</pre>
        </section>
      )}
    </section>
  );
}
