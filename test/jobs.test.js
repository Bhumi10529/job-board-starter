
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.js";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("loads the jobs file", async () => {
  const { loadJobs } = await import("../lib/jobs.js");
  const jobs = await loadJobs();

  assert.ok(jobs.length >= 8);
  assert.ok(jobs.every((j) => j.id && j.title));
});

test("search matches title, company and place, ignoring case", async () => {
  const { loadJobs, searchJobs } = await import("../lib/jobs.js");
  const jobs = await loadJobs();

  assert.equal(searchJobs(jobs, "intern").length, jobs.length);
  assert.deepEqual(
    searchJobs(jobs, "REMOTE").map((j) => j.id),
    ["j1", "j3", "j6", "j8"]
  );
  assert.deepEqual(searchJobs(jobs, "kosha").map((j) => j.id), ["j4"]);
  assert.equal(searchJobs(jobs, "").length, jobs.length);
});

test("findJob returns null for an unknown id", async () => {
  const { loadJobs, findJob } = await import("../lib/jobs.js");
  const jobs = await loadJobs();

  assert.equal(findJob(jobs, "j2").company, "Kite Learning");
  assert.equal(findJob(jobs, "nope"), null);
});

test("saved jobs API supports save, duplicate, list and remove", async () => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const savedFile = join(directory, "saved-jobs.json");

  const previousFile = process.env.SAVED_FILE;
  process.env.SAVED_FILE = savedFile;

  const server = createApp();

  try {
    await new Promise((resolve) => server.listen(0, resolve));

    const address = server.address();
    const baseUrl = `http://localhost:${address.port}`;

    // Save a job
    let response = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });

    assert.equal(response.status, 201);

    // Prevent duplicate
    response = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });

    assert.equal(response.status, 200);

    // Retrieve saved jobs
    response = await fetch(`${baseUrl}/api/saved`);
    const savedJobs = await response.json();

    assert.equal(savedJobs.length, 1);
    assert.equal(savedJobs[0].id, "j1");

    // Remove job
    response = await fetch(`${baseUrl}/api/saved/j1`, {
      method: "DELETE"
    });

    assert.equal(response.status, 200);

    // Check empty list
    response = await fetch(`${baseUrl}/api/saved`);
    assert.deepEqual(await response.json(), []);

  } finally {
    await new Promise((resolve) => server.close(resolve));

    if (previousFile === undefined) {
      delete process.env.SAVED_FILE;
    } else {
      process.env.SAVED_FILE = previousFile;
    }

    await rm(directory, { recursive: true, force: true });
  }
});

test("unknown job cannot be saved", async () => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const previousFile = process.env.SAVED_FILE;

  process.env.SAVED_FILE = join(directory, "saved-jobs.json");

  const server = createApp();

  try {
    await new Promise((resolve) => server.listen(0, resolve));

    const baseUrl = `http://localhost:${server.address().port}`;

    const response = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "unknown" })
    });

    assert.equal(response.status, 404);

  } finally {
    await new Promise((resolve) => server.close(resolve));

    if (previousFile === undefined) {
      delete process.env.SAVED_FILE;
    } else {
      process.env.SAVED_FILE = previousFile;
    }

    await rm(directory, { recursive: true, force: true });
  }
});
