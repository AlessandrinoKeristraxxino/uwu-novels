import type { StoryDocument, StoryNode } from "../story/types";
import { createChoice, createDialogueBlock, createNarrationBlock } from "../story/story";

type InspectorProps = {
  story: StoryDocument;
  node: StoryNode | null;
  onChangeNode: (node: StoryNode) => void;
  onSetStart: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
};

export function Inspector({
  story,
  node,
  onChangeNode,
  onSetStart,
  onDeleteNode,
}: InspectorProps) {
  if (!node) {
    return (
      <aside className="editor-inspector">
        <h2>Scene</h2>
        <p>Select a scene on the canvas to edit its lines and choices.</p>
      </aside>
    );
  }

  const otherNodes = story.nodes.filter((item) => item.id !== node.id);

  return (
    <aside className="editor-inspector">
      <h2>Scene</h2>
      <label className="editor-field">
        Title
        <input
          value={node.title}
          onChange={(event) => onChangeNode({ ...node, title: event.target.value })}
        />
      </label>

      <div className="editor-inline-actions">
        <button
          type="button"
          className="editor-secondary"
          onClick={() => onSetStart(node.id)}
          disabled={story.startNodeId === node.id}
        >
          {story.startNodeId === node.id ? "Start scene" : "Set as start"}
        </button>
        <button
          type="button"
          className="editor-danger"
          onClick={() => onDeleteNode(node.id)}
          disabled={story.nodes.length <= 1}
        >
          Delete scene
        </button>
      </div>

      <h3>Lines</h3>
      {node.blocks.map((block, index) => (
        <div key={block.id} className="editor-block">
          <div className="editor-inline-actions">
            <select
              value={block.type}
              onChange={(event) => {
                const type = event.target.value;
                const blocks = node.blocks.map((item, itemIndex) => {
                  if (itemIndex !== index) {
                    return item;
                  }
                  if (type === "dialogue") {
                    return {
                      id: item.id,
                      type: "dialogue" as const,
                      speaker: item.type === "dialogue" ? item.speaker : "",
                      text: item.text,
                    };
                  }
                  return { id: item.id, type: "narration" as const, text: item.text };
                });
                onChangeNode({ ...node, blocks });
              }}
            >
              <option value="narration">Narration</option>
              <option value="dialogue">Dialogue</option>
            </select>
            <button
              type="button"
              className="editor-secondary"
              onClick={() =>
                onChangeNode({
                  ...node,
                  blocks: node.blocks.filter((item) => item.id !== block.id),
                })
              }
            >
              Remove
            </button>
          </div>
          {block.type === "dialogue" && (
            <input
              placeholder="Speaker"
              value={block.speaker}
              onChange={(event) =>
                onChangeNode({
                  ...node,
                  blocks: node.blocks.map((item) =>
                    item.id === block.id && item.type === "dialogue"
                      ? { ...item, speaker: event.target.value }
                      : item,
                  ),
                })
              }
            />
          )}
          <textarea
            rows={3}
            placeholder="Text"
            value={block.text}
            onChange={(event) =>
              onChangeNode({
                ...node,
                blocks: node.blocks.map((item) =>
                  item.id === block.id ? { ...item, text: event.target.value } : item,
                ),
              })
            }
          />
        </div>
      ))}
      <div className="editor-inline-actions">
        <button
          type="button"
          className="editor-secondary"
          onClick={() =>
            onChangeNode({ ...node, blocks: [...node.blocks, createNarrationBlock()] })
          }
        >
          Add narration
        </button>
        <button
          type="button"
          className="editor-secondary"
          onClick={() =>
            onChangeNode({ ...node, blocks: [...node.blocks, createDialogueBlock()] })
          }
        >
          Add dialogue
        </button>
      </div>

      <h3>Choices</h3>
      {node.choices.map((choice) => (
        <div key={choice.id} className="editor-block">
          <input
            value={choice.text}
            placeholder="Choice text"
            onChange={(event) =>
              onChangeNode({
                ...node,
                choices: node.choices.map((item) =>
                  item.id === choice.id ? { ...item, text: event.target.value } : item,
                ),
              })
            }
          />
          <label className="editor-field">
            Target scene
            <select
              value={choice.targetNodeId ?? ""}
              onChange={(event) =>
                onChangeNode({
                  ...node,
                  choices: node.choices.map((item) =>
                    item.id === choice.id
                      ? { ...item, targetNodeId: event.target.value || null }
                      : item,
                  ),
                })
              }
            >
              <option value="">Not connected</option>
              {story.nodes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title || item.id}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="editor-secondary"
            onClick={() =>
              onChangeNode({
                ...node,
                choices: node.choices.filter((item) => item.id !== choice.id),
              })
            }
          >
            Remove choice
          </button>
        </div>
      ))}
      <button
        type="button"
        className="editor-secondary"
        onClick={() => onChangeNode({ ...node, choices: [...node.choices, createChoice()] })}
      >
        Add choice
      </button>

      <label className="editor-field">
        Next scene if there are no choices
        <select
          value={node.nextNodeId ?? ""}
          onChange={(event) =>
            onChangeNode({ ...node, nextNodeId: event.target.value || null })
          }
        >
          <option value="">End of path</option>
          {otherNodes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title || item.id}
            </option>
          ))}
        </select>
      </label>
      <p className="editor-help">
        Drag from a choice handle or the Next handle to another scene, or pick a target here.
      </p>
    </aside>
  );
}
