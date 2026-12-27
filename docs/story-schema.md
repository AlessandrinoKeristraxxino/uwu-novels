# UwU Novels story JSON (schema version 1)

This is the export format written by the React Flow editor. A future Rust player can parse it with `serde_json`. There is no Rust engine in this repository.

The machine-readable contract is [`schema/uwu-story.v1.schema.json`](../schema/uwu-story.v1.schema.json).

## Design rules for serde-json

- The document is one JSON object, UTF-8, not an array.
- Keys are camelCase. In Rust, use `#[serde(rename_all = "camelCase")]`.
- Every documented field is always present. Missing optional values are JSON `null`, not omitted keys.
- Blocks are a tagged union. The tag field is `type`, with values `narration` and `dialogue`. In Rust this maps to `#[serde(tag = "type")]`.
- Ids are non-empty strings (UUIDs in the editor).
- `schemaVersion` is the integer `1`.
- Arrays are always present, even when empty.
- Node `position` is editor layout only. A runtime can ignore it.
- Unknown fields should be rejected by a strict reader (`deny_unknown_fields`) until a later schema version says otherwise.

## Document

```json
{
  "schemaVersion": 1,
  "projectId": "8f1c2a10-6b3e-4d91-9a44-2c0b7e5d1a11",
  "title": "First light",
  "description": null,
  "startNodeId": "scene-opening",
  "nodes": [
    {
      "id": "scene-opening",
      "title": "Opening",
      "order": 0,
      "position": { "x": 80, "y": 120 },
      "blocks": [
        {
          "id": "block-1",
          "type": "narration",
          "text": "The station lights flicker on."
        },
        {
          "id": "block-2",
          "type": "dialogue",
          "speaker": "Mika",
          "text": "You came back."
        }
      ],
      "choices": [
        {
          "id": "choice-stay",
          "text": "Stay and talk",
          "targetNodeId": "scene-talk"
        },
        {
          "id": "choice-leave",
          "text": "Leave",
          "targetNodeId": "scene-leave"
        }
      ],
      "nextNodeId": null
    }
  ]
}
```

## Field meanings

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Export format version. Readers should refuse unknown versions. |
| `projectId` | Project id from the site database or local store. |
| `title` | Project title. |
| `description` | Optional project description, or `null`. |
| `startNodeId` | Node where playback begins. Must match one `nodes[].id`. |
| `nodes` | Story graph nodes. Each node is one scene. |
| `nodes[].id` | Stable node id. Choice and next targets refer to this. |
| `nodes[].title` | Scene name shown in the editor. |
| `nodes[].order` | Stable integer order, also stored on `Scene.order`. |
| `nodes[].position` | Canvas coordinates `{ x, y }` as JSON numbers. |
| `nodes[].blocks` | Ordered narration and dialogue lines. |
| `nodes[].choices` | Player choices. Each choice has display `text` and `targetNodeId`. |
| `nodes[].nextNodeId` | Automatic next scene when `choices` is empty. `null` ends that path. |

Playback rule for a future engine:

1. Start at `startNodeId`.
2. Show `blocks` in order.
3. If `choices` is not empty, wait for a choice and jump to `targetNodeId`.
4. Otherwise, if `nextNodeId` is a string, jump there.
5. Otherwise, stop.

A `targetNodeId` or `nextNodeId` of `null` means that branch is unfinished. The editor still exports it so authors can save incomplete graphs.

## Persistence mapping

Each story node is one `Scene` row:

- `Scene.id` = `nodes[].id`
- `Scene.name` = `nodes[].title`
- `Scene.order` = `nodes[].order`
- `Scene.blocks` = JSON object:

```json
{
  "schemaVersion": 1,
  "position": { "x": 80, "y": 120 },
  "isStart": true,
  "blocks": [],
  "choices": [],
  "nextNodeId": null
}
```

Older scenes whose `blocks` value is still the default empty array `[]` load as a node with no lines, choices, or next target.

## Rust sketch

```rust
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct StoryDocument {
    schema_version: u32,
    project_id: String,
    title: String,
    description: Option<String>,
    start_node_id: String,
    nodes: Vec<StoryNode>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct StoryNode {
    id: String,
    title: String,
    order: i32,
    position: Position,
    blocks: Vec<StoryBlock>,
    choices: Vec<Choice>,
    next_node_id: Option<String>,
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
enum StoryBlock {
    Narration { id: String, text: String },
    Dialogue { id: String, speaker: String, text: String },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Choice {
    id: String,
    text: String,
    target_node_id: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Position {
    x: f64,
    y: f64,
}
```

`Option<String>` accepts JSON `null`. `schemaVersion` must be `1`.
