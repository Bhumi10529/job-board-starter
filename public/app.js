const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved-jobs");
const savedEmpty = document.getElementById("saved-empty");

// Display job information
function createJobText(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

// Load and display available jobs
async function show(query = "") {
  try {
    const res = await fetch(`/api/jobs?q=${encodeURIComponent(query)}`);
    const jobs = await res.json();

    list.innerHTML = "";

    for (const job of jobs) {
      const li = document.createElement("li");

      const details = document.createElement("p");
      details.textContent = createJobText(job);

      const button = document.createElement("button");
      button.textContent = "Save Job";
      button.className = "save-btn";

      button.addEventListener("click", () => saveJob(job.id));

      li.append(details, button);
      list.append(li);
    }
  } catch (error) {
    list.textContent = "Unable to load jobs. Please try again.";
  }
}

// Save a job
async function saveJob(jobId) {
  try {
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ jobId })
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Unable to save job.");
      return;
    }

    await showSavedJobs();
    alert("Job saved successfully!");
  } catch (error) {
    alert("Something went wrong while saving the job.");
  }
}

// Load and display saved jobs
async function showSavedJobs() {
  try {
    const res = await fetch("/api/saved");
    const jobs = await res.json();

    if (!res.ok) {
      throw new Error("Unable to load saved jobs.");
    }

    savedList.innerHTML = "";
    savedEmpty.hidden = jobs.length > 0;

    for (const job of jobs) {
      const li = document.createElement("li");

      const details = document.createElement("p");
      details.textContent = createJobText(job);

      const button = document.createElement("button");
      button.textContent = "Remove";
      button.className = "remove-btn";

      button.addEventListener("click", () => removeJob(job.id));

      li.append(details, button);
      savedList.append(li);
    }
  } catch (error) {
    savedList.textContent = "Unable to load saved jobs.";
  }
}

// Remove a saved job
async function removeJob(jobId) {
  try {
    const res = await fetch(
      `/api/saved/${encodeURIComponent(jobId)}`,
      { method: "DELETE" }
    );

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Unable to remove job.");
      return;
    }

    await showSavedJobs();
  } catch (error) {
    alert("Something went wrong while removing the job.");
  }
}

// Search jobs
search.addEventListener("input", () => show(search.value));

// Initial page loading
show();
showSavedJobs();