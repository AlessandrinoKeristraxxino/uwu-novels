import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { StoryNode } from "../story/types";

export type SceneNodeData = {
  node: StoryNode;
  isStart: boolean;
};

export type SceneFlowNode = Node<SceneNodeData, "scene">;

export function SceneNode({ data, selected }: NodeProps<SceneFlowNode>) {
  const preview = data.node.blocks[0];
  const previewText = preview
    ? preview.type === "dialogue"
      ? `${preview.speaker || "Speaker"}: ${preview.text || "..."}`
      : preview.text || "Empty narration"
    : "No lines yet";

  return (
    <div className={`scene-node ${selected ? "selected" : ""} ${data.isStart ? "start" : ""}`}>
      <Handle type="target" position={Position.Left} />
      <div className="scene-node-header">
        <strong>{data.node.title || "Untitled scene"}</strong>
        {data.isStart && <span className="scene-start-badge">Start</span>}
      </div>
      <p className="scene-node-preview">{previewText}</p>
      <ul className="scene-node-choices">
        {data.node.choices.map((choice) => (
          <li key={choice.id}>
            <span>{choice.text || "Untitled choice"}</span>
            <Handle
              type="source"
              position={Position.Right}
              id={`choice:${choice.id}`}
              className="choice-handle"
            />
          </li>
        ))}
      </ul>
      <div className="scene-node-next">
        <span>Next</span>
        <Handle type="source" position={Position.Bottom} id="next" />
      </div>
    </div>
  );
}
