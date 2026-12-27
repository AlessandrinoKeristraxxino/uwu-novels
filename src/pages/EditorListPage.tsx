import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createProject, deleteProject, listProjects } from "../api/projects";
import type { ProjectSummary } from "../story/types";
import "../editor/editor.css";

export default function EditorListPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    listProjects()
      .then((next) => {
        if (!cancelled) {
          setProjects(next);
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load projects. Start the backend to save stories.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const story = await createProject(title.trim() || "Untitled novel");
      navigate(`/editor/${story.projectId}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create project.");
    }
  }

  async function handleDelete(projectId: string) {
    setError("");
    try {
      await deleteProject(projectId);
      setProjects(await listProjects());
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete project.");
    }
  }

  return (
    <section className="editor-list-page">
      <h1>Story editor</h1>
      <p>
        Create a visual novel, connect scenes with choices, then export JSON for a future player.
        Login is still a stub, so projects are stored for this local site rather than a real account.
      </p>

      <form className="editor-create-form" onSubmit={(event) => void handleCreate(event)}>
        <label className="editor-field">
          New project title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="My visual novel"
          />
        </label>
        <button type="submit" className="editor-primary">
          Create project
        </button>
      </form>

      {error && (
        <p className="editor-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <p>No projects yet. Create one to open the flow editor.</p>
      ) : (
        <ul className="editor-project-list">
          {projects.map((project) => (
            <li key={project.id}>
              <div>
                <strong>{project.title}</strong>
                <span>
                  {project.sceneCount} scene{project.sceneCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="editor-inline-actions">
                <Link className="editor-primary editor-link-button" to={`/editor/${project.id}`}>
                  Open
                </Link>
                <button
                  type="button"
                  className="editor-danger"
                  onClick={() => void handleDelete(project.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
