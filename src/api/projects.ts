import type { ProjectSummary, StoryDocument } from "../story/types";

type ApiErrorBody = {
  error?: string;
};

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body.error) {
      return body.error;
    }
  } catch {
    // Fall through to the status text.
  }
  return `Request failed (${response.status})`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const body = await request<{ projects: ProjectSummary[] }>("/api/projects");
  return body.projects;
}

export async function createProject(title: string, description?: string): Promise<StoryDocument> {
  const body = await request<{ story: StoryDocument }>("/api/projects", {
    method: "POST",
    body: JSON.stringify({ title, description: description ?? null }),
  });
  return body.story;
}

export async function loadProject(projectId: string): Promise<StoryDocument> {
  const body = await request<{ story: StoryDocument }>(`/api/projects/${projectId}`);
  return body.story;
}

export async function saveProjectStory(story: StoryDocument): Promise<StoryDocument> {
  const body = await request<{ story: StoryDocument }>(`/api/projects/${story.projectId}/story`, {
    method: "PUT",
    body: JSON.stringify({ story }),
  });
  return body.story;
}

export async function deleteProject(projectId: string): Promise<void> {
  await request<void>(`/api/projects/${projectId}`, { method: "DELETE" });
}

export async function exportProjectStory(projectId: string): Promise<StoryDocument> {
  return request<StoryDocument>(`/api/projects/${projectId}/export`);
}
