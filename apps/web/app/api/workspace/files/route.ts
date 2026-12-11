import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDirectory, all, atomic, get, put, remove } from "@/lib/server/workspace-db";
import { checkOrigin, session } from "@/lib/server/workspace-session";
import type { WorkspaceTask } from "@/lib/workspace-types";
import { readBoundedBody } from "@/lib/server/request-body";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Attachment = {
  id: string;
  owner: string;
  taskId: string;
  name: string;
  size: number;
};

const QUOTA_BYTES = 50_000_000;

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    if (Number(request.headers.get("content-length")) > 5300000) {
      throw new Error("Files must be smaller than 5 MB.");
    }
    const { me, key } = await session();
    limitWorkspaceActions(key, "upload", 10);
    const bytes = await readBoundedBody(request, 5300000);
    const form = await new Response(bytes as Uint8Array<ArrayBuffer>, {
      headers: { "Content-Type": request.headers.get("Content-Type") || "" },
    }).formData();
    const taskId = String(form.get("taskId") || "");
    const task = get<WorkspaceTask>("tasks", taskId);
    if (!task || ![task.poster, task.builder].includes(me.id)) {
      throw new Error("Only participants can attach files.");
    }
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5000000) {
      throw new Error("Choose a file between 1 byte and 5 MB.");
    }
    if (!/\.(pdf|png|jpe?g|webp|txt|md|csv|json)$/i.test(file.name)) {
      throw new Error("Use a PDF, image, text, Markdown, CSV, or JSON file.");
    }

    const id = randomUUID();
    const name = file.name.slice(0, 150);
    const size = file.size;

    // Reserve quota inside the DB lock before writing bytes to disk.
    atomic(() => {
      const used = all<Attachment>("files")
        .filter((f) => f.owner === me.id)
        .reduce((sum, f) => sum + f.size, 0);
      if (used + size > QUOTA_BYTES) {
        throw new Error("This workspace has reached its 50 MB attachment allowance.");
      }
      put("files", id, { id, owner: me.id, taskId, name, size } satisfies Attachment);
    });

    try {
      const directory = path.join(dataDirectory, "attachments");
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, id), Buffer.from(await file.arrayBuffer()), { flag: "wx" });
    } catch (error) {
      remove("files", id);
      try {
        await unlink(path.join(dataDirectory, "attachments", id));
      } catch {
        /* File may never have been created. */
      }
      throw error instanceof Error ? error : new Error("Upload failed.");
    }

    return Response.json({ id, name: file.name });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 400 },
    );
  }
}

export async function GET(request: Request) {
  const { me } = await session();
  const id = new URL(request.url).searchParams.get("id") || "";
  const file = get<Attachment>("files", id);
  const task = file ? get<WorkspaceTask>("tasks", file.taskId) : undefined;
  if (!file || !task || ![task.poster, task.builder].includes(me.id)) {
    return Response.json({ error: "Attachment unavailable." }, { status: 404 });
  }
  try {
    const data = await readFile(path.join(dataDirectory, "attachments", file.id));
    return new Response(data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json({ error: "File unavailable." }, { status: 404 });
  }
}
