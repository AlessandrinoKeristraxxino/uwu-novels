import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { loadProject } from "../api/projects";
import { StoryEditor } from "../editor/StoryEditor";
import type { StoryDocument } from "../story/types";
import "../editor/editor.css";

export default function EditorPage() {
  const { projectId } = useParams();
  const [story, setStory] = useState<StoryDocument | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!projectId) {
      return;
    }
    let cancelled = false;
    loadProject(projectId)
      .then((next) => {
        if (!cancelled) {
          setStory(next);
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load project.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  if (!projectId) {
    return (
      <section className="editor-list-page">
        <h1>Could not open editor</h1>
        <p className="editor-error">Missing project id.</p>
        <Link to="/editor">Back to projects</Link>
      </section>
    );
  }

  if (error) {
    return (
      <section className="editor-list-page">
        <h1>Could not open editor</h1>
        <p className="editor-error">{error}</p>
        <Link to="/editor">Back to projects</Link>
      </section>
    );
  }

  if (!story) {
    return (
      <section className="editor-list-page">
        <p>Loading story...</p>
      </section>
    );
  }

  return <StoryEditor key={story.projectId} initialStory={story} />;
}
