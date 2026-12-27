
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const SAVED_FILE = new URL(
  process.env.SAVED_FILE ?? "./saved-jobs.json",
  import.meta.url
);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(body));
}

// Read saved job IDs from JSON file
async function loadSavedIds() {
  try {
    return JSON.parse(await readFile(SAVED_FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// Save job IDs to JSON file
async function storeSavedIds(ids) {
  await writeFile(SAVED_FILE, JSON.stringify(ids, null, 2));
}

// Read request body
async function readBody(req) {
  let body = "";

  for await (const chunk of req) {
    body += chunk;
  }

  return JSON.parse(body);
}

export function createApp() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      // Get all jobs
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(
          res,
          200,
          searchJobs(jobs, url.searchParams.get("q"))
        );
      }

      // Get saved jobs
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const savedIds = await loadSavedIds();

        const savedJobs = savedIds
          .map((id) => findJob(jobs, id))
          .filter(Boolean);

        return sendJson(res, 200, savedJobs);
      }

      // Save a job
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;

        try {
          body = await readBody(req);
        } catch {
          return sendJson(res, 400, {
            error: "Invalid JSON request body"
          });
        }

        const jobId = body?.jobId;

        if (typeof jobId !== "string" || !jobId.trim()) {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        const jobs = await loadJobs();
        const job = findJob(jobs, jobId);

        if (!job) {
          return sendJson(res, 404, {
            error: "Job not found"
          });
        }

        const savedIds = await loadSavedIds();

        if (savedIds.includes(jobId)) {
          return sendJson(res, 200, {
            message: "Job is already saved",
            job
          });
        }

        savedIds.push(jobId);
        await storeSavedIds(savedIds);

        return sendJson(res, 201, {
          message: "Job saved successfully",
          job
        });
      }

      // Remove a saved job
      if (
        req.method === "DELETE" &&
        url.pathname.startsWith("/api/saved/")
      ) {
        const jobId = decodeURIComponent(
          url.pathname.slice("/api/saved/".length)
        );

        const jobs = await loadJobs();

        if (!jobId || !findJob(jobs, jobId)) {
          return sendJson(res, 404, {
            error: "Job not found"
          });
        }

        const savedIds = await loadSavedIds();

        if (!savedIds.includes(jobId)) {
          return sendJson(res, 404, {
            error: "This job is not in your saved list"
          });
        }

        const updatedIds = savedIds.filter((id) => id !== jobId);
        await storeSavedIds(updatedIds);

        return sendJson(res, 200, {
          message: "Job removed successfully"
        });
      }

      // Serve frontend
      if (
        req.method === "GET" &&
        (url.pathname === "/" || url.pathname === "/app.js")
      ) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html")
          ? "text/html"
          : "text/javascript";

        const content = await readFile(
          new URL(`./public/${file}`, import.meta.url)
        );

        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`
        });

        return res.end(content);
      }

      return sendJson(res, 404, {
        error: "Not found"
      });

    } catch (error) {
      console.error(error);

      return sendJson(res, 500, {
        error: "Something went wrong"
      });
    }
  });
}

// Start server
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp().listen(PORT, () => {
    console.log(`Job board on http://localhost:${PORT}`);
  });
}
