"use client";

import { useMemo, useState } from "react";

type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  posted_at_text?: string;
  apply_url: string;
  source?: string;
};

function splitPipeline(text: string): string[] {
  return text
    .split("\n---\n")
    .map((p) => p.trim())
    .filter(Boolean);
}

type StyleFactory = (...args: any[]) => React.CSSProperties;
type Styles = Record<string, React.CSSProperties | StyleFactory>;

export default function Home() {
  const userId = "demo-user";
  const [tab, setTab] = useState<"jobs" | "resume">("jobs");

  // -----------------------
  // Jobs state
  // -----------------------
  const [query, setQuery] = useState("Software Developer");
  const [location, setLocation] = useState("Toronto, ON");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string>("");

  async function searchJobs() {
    setJobsLoading(true);
    setJobsError("");
    try {
      const res = await fetch("http://localhost:8000/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, location, within_hours: 168 }), // 7 days
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || "Job search failed");
      setJobs(data.results || []);
    } catch (e: any) {
      setJobsError(e?.message || "Something went wrong");
    } finally {
      setJobsLoading(false);
    }
  }

  // -----------------------
  // Resume state
  // -----------------------
  const defaultPipeline = useMemo(
    () => `This is the job description. Don't reply anything.
---
Create a resume for this job. Add 3 previous job experiences. I have 5 years of experience. In my recent experience, I worked at Fidelity as a software developer. As part of Fidelity Canada’s AXIS and NEXUS teams, I contributed to the development and support of core platforms that power the firm’s Transfer Agency and client servicing operations.
At Reach networks I worked on a customer-facing web platform for a retail client.
At FICO, I worked as a software engineer 1 on a process designer project (FICO Platform Orchestration Capability).
---
Add number quantifiers to the resume points. Give 5 resume points each.
---
Add key technologies for each experience after the bullet points.
---
Please include these skills in my resume even if not mentioned in JD:
FastAPI, Spring Boot, Node.js, Express, React, Next.js, Redux, Angular, HTML5, CSS3, Tailwind, MySQL, MongoDB, Jenkins
---
Add all additional relevant skills, Improve resume points
---
give me ats score out of 100
---
make above improvements to increase ats. Give me ats score now
---
Write skills in comma separated way after each side heading in skills section. Bold side heading.
Cut down summary section to 3-4 lines.
Don’t bold text unless heading.
give final resume with bullet points under experience along with key technologies, so that I can copy paste in word along with ats score`,
    []
  );

  const [pipelineText, setPipelineText] = useState(defaultPipeline);
  const [pipelineSavedCount, setPipelineSavedCount] = useState<number>(0);

  const [resumeId, setResumeId] = useState<string>("");
  const [baseResume, setBaseResume] = useState<string>("Paste your base resume here...");
  const [jdText, setJdText] = useState<string>("Paste JD here...");

  const [stepNo, setStepNo] = useState<number>(0);
  const [output, setOutput] = useState<string>("");
  const [generatedResume, setGeneratedResume] = useState<string>("");

  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string>("");

  const pipelineCount = pipelineSavedCount || splitPipeline(pipelineText).length;
  const pipelineDone = pipelineCount > 0 && stepNo === pipelineCount;

  async function savePipeline() {
    setResumeLoading(true);
    setResumeError("");
    setOutput("");
    try {
      const prompts = splitPipeline(pipelineText);
      const res = await fetch("http://localhost:8000/pipeline/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, prompts }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || "Failed to save pipeline");
      setPipelineSavedCount(data.count || 0);
      setOutput(`✅ Saved pipeline prompts: ${data.count}`);
    } catch (e: any) {
      setResumeError(e?.message || "Something went wrong");
    } finally {
      setResumeLoading(false);
    }
  }

  async function createResume() {
    setResumeLoading(true);
    setResumeError("");
    setOutput("");
    setGeneratedResume("");
    setStepNo(0);
    try {
      const res = await fetch("http://localhost:8000/resume/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, base_resume_text: baseResume }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || "Failed to create resume");
      setResumeId(data.resume_id);
      setOutput(`✅ Resume created: ${data.resume_id}`);
    } catch (e: any) {
      setResumeError(e?.message || "Something went wrong");
    } finally {
      setResumeLoading(false);
    }
  }

  async function runNextStep() {
    if (!resumeId) {
      alert("Create resume first.");
      return;
    }
    setResumeLoading(true);
    setResumeError("");
    try {
      const res = await fetch("http://localhost:8000/resume/run_next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          resume_id: resumeId,
          jd_text: jdText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || "Failed to run next step");
      setStepNo(data.step_no);
      setOutput(data.output_text || "");
      setGeneratedResume(data.updated_resume_text || "");
    } catch (e: any) {
      setResumeError(e?.message || "Something went wrong");
    } finally {
      setResumeLoading(false);
    }
  }

  async function downloadFile(url: string, filename: string) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail || "Download failed");
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(blobUrl);
    } catch (e: any) {
      alert(e?.message || "Download error");
    }
  }

  // -----------------------
  // Styles
  // -----------------------
  const styles: Styles = {
    page: { fontFamily: "system-ui", padding: 24, background: "#f7f7fb", minHeight: "100vh" },
    shell: { maxWidth: 1100, margin: "0 auto" },
    headerRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 },
    title: { fontSize: 22, fontWeight: 800, margin: 0 },
    tabs: { display: "flex", gap: 8 },

    tabBtn: (active: boolean): React.CSSProperties => ({
      padding: "10px 14px",
      borderRadius: 12,
      border: "1px solid #ddd",
      background: active ? "#111" : "#fff",
      color: active ? "#fff" : "#111",
      cursor: "pointer",
      fontWeight: 700,
    }),

    card: {
      background: "#fff",
      border: "1px solid #e7e7ee",
      borderRadius: 16,
      padding: 16,
      boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
    },
    grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
    input: { width: "100%", padding: 10, borderRadius: 12, border: "1px solid #ddd" },
    textarea: { width: "100%", padding: 10, borderRadius: 12, border: "1px solid #ddd", minHeight: 150 },

    button: (primary: boolean, disabled?: boolean): React.CSSProperties => ({
      padding: "10px 12px",
      borderRadius: 12,
      border: primary ? "1px solid #111" : "1px solid #ddd",
      background: primary ? "#111" : "#fff",
      color: primary ? "#fff" : "#111",
      cursor: disabled ? "not-allowed" : "pointer",
      fontWeight: 700,
      opacity: disabled ? 0.5 : 1,
    }),

    small: { fontSize: 13, opacity: 0.8 },
    error: { color: "#b00020", fontWeight: 700, marginTop: 8 },
    pre: { whiteSpace: "pre-wrap", background: "#f3f4f7", padding: 12, borderRadius: 12, border: "1px solid #e3e3ea" },
    jobCard: { padding: 14, borderRadius: 14, border: "1px solid #eee", background: "#fff" },
    jobTitle: { fontWeight: 900, marginBottom: 4 },
    jobMeta: { fontSize: 13, opacity: 0.8, marginBottom: 10 },
  };

  return (
    <main style={styles.page as React.CSSProperties}>
      <div style={styles.shell as React.CSSProperties}>
        <div style={styles.headerRow as React.CSSProperties}>
          <h1 style={styles.title as React.CSSProperties}>Job Finder + Resume Tailor (Pipeline)</h1>

          <div style={styles.tabs as React.CSSProperties}>
            <button
              style={(styles.tabBtn as (active: boolean) => React.CSSProperties)(tab === "jobs")}
              onClick={() => setTab("jobs")}
            >
              Jobs
            </button>
            <button
              style={(styles.tabBtn as (active: boolean) => React.CSSProperties)(tab === "resume")}
              onClick={() => setTab("resume")}
            >
              Resume Tailor
            </button>
          </div>
        </div>

        <div style={{ height: 14 }} />

        {tab === "jobs" && (
          <div style={styles.card as React.CSSProperties}>
            <h2 style={{ marginTop: 0 }}>Search Jobs (past 7 days)</h2>

            <div style={styles.grid2 as React.CSSProperties}>
              <div>
                <div style={styles.small as React.CSSProperties}>Keyword</div>
                <input style={styles.input as React.CSSProperties} value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <div>
                <div style={styles.small as React.CSSProperties}>Location</div>
                <input style={styles.input as React.CSSProperties} value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <button
                style={(styles.button as any)(true, jobsLoading)}
                onClick={searchJobs}
                disabled={jobsLoading}
              >
                {jobsLoading ? "Searching..." : "Search (past 7 days)"}
              </button>

              <button
                style={(styles.button as any)(false, jobsLoading)}
                disabled={jobsLoading}
                onClick={async () => {
                  setJobsLoading(true);
                  setJobsError("");
                  try {
                    const res = await fetch("http://localhost:8000/jobs/demo");
                    const data = await res.json();
                    setJobs(data.results || []);
                  } finally {
                    setJobsLoading(false);
                  }
                }}
              >
                Load Demo Jobs
              </button>
            </div>

            {jobsError && <div style={styles.error as React.CSSProperties}>{jobsError}</div>}

            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {jobs.length === 0 && <div style={styles.small as React.CSSProperties}>No results yet.</div>}

              {jobs.map((j) => (
                <div key={j.id} style={styles.jobCard as React.CSSProperties}>
                  <div style={styles.jobTitle as React.CSSProperties}>{j.title} — {j.company}</div>
                  <div style={styles.jobMeta as React.CSSProperties}>
                    {j.location} • Posted: {j.posted_at_text ?? "N/A"} • Source: {j.source ?? "N/A"}
                  </div>
                  <button
                    style={(styles.button as any)(true)}
                    onClick={() => window.open(j.apply_url, "_blank", "noopener,noreferrer")}
                  >
                    Apply (opens posting)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "resume" && (
          <div style={styles.card as React.CSSProperties}>
            <h2 style={{ marginTop: 0 }}>Resume Tailor (Saved Pipeline)</h2>

            <div style={styles.small as React.CSSProperties}>
              Save prompts once → Create resume once → paste JD → click Next Step until done.
            </div>

            <div style={{ height: 10 }} />

            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <h3 style={{ margin: 0 }}>1) Your Prompt Pipeline</h3>
                <div style={styles.small as React.CSSProperties}>
                  Saved prompts: <b>{pipelineSavedCount || 0}</b>
                </div>
              </div>

              <div style={styles.small as React.CSSProperties}>(Separate prompts with a line that contains exactly <b>---</b>)</div>
              <textarea
                style={{ ...(styles.textarea as React.CSSProperties), minHeight: 220 }}
                value={pipelineText}
                onChange={(e) => setPipelineText(e.target.value)}
              />

              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                <button
                  style={(styles.button as any)(true, resumeLoading)}
                  onClick={savePipeline}
                  disabled={resumeLoading}
                >
                  {resumeLoading ? "Working..." : "Save My Pipeline"}
                </button>
              </div>
            </div>

            <div style={{ height: 14 }} />

            <div style={styles.grid2 as React.CSSProperties}>
              <div>
                <h3 style={{ marginTop: 0 }}>2) Base Resume</h3>
                <textarea
                  style={{ ...(styles.textarea as React.CSSProperties), minHeight: 220 }}
                  value={baseResume}
                  onChange={(e) => setBaseResume(e.target.value)}
                />

                <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                  <button
                    style={(styles.button as any)(true, resumeLoading)}
                    onClick={createResume}
                    disabled={resumeLoading}
                  >
                    {resumeLoading ? "Working..." : "Create Resume"}
                  </button>
                </div>

                <div style={{ marginTop: 8, ...(styles.small as React.CSSProperties) }}>
                  Resume ID: <b>{resumeId || "(not created yet)"}</b>
                </div>
              </div>

              <div>
                <h3 style={{ marginTop: 0 }}>3) Job Description</h3>
                <textarea
                  style={{ ...(styles.textarea as React.CSSProperties), minHeight: 220 }}
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                />

                <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                  <button
                    style={(styles.button as any)(true, resumeLoading)}
                    onClick={runNextStep}
                    disabled={resumeLoading}
                  >
                    {resumeLoading ? "Working..." : "Next Step"}
                  </button>

                  <div style={{ alignSelf: "center", ...(styles.small as React.CSSProperties) }}>
                    Step: <b>{stepNo || "-"}</b> / <b>{pipelineCount || "-"}</b>
                  </div>
                </div>

                {resumeError && <div style={styles.error as React.CSSProperties}>{resumeError}</div>}
              </div>
            </div>

            <div style={{ height: 14 }} />

            <h3 style={{ marginTop: 0 }}>AI Output</h3>
            <pre style={styles.pre as React.CSSProperties}>{output || "(no output yet)"}</pre>

            <div style={{ height: 10 }} />

            <h3 style={{ marginTop: 0 }}>Generated Resume (latest)</h3>
            <pre style={styles.pre as React.CSSProperties}>{generatedResume || "(resume not generated yet)"}</pre>

            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <button
                style={(styles.button as any)(false, !pipelineDone || !resumeId)}
                disabled={!pipelineDone || !resumeId}
                onClick={() => downloadFile(`http://localhost:8000/resume/${resumeId}/export/docx`, "resume.docx")}
              >
                Download Word (enabled after final step)
              </button>

              <button
                style={(styles.button as any)(false, !pipelineDone || !resumeId)}
                disabled={!pipelineDone || !resumeId}
                onClick={() => downloadFile(`http://localhost:8000/resume/${resumeId}/export/pdf`, "resume.pdf")}
              >
                Download PDF (enabled after final step)
              </button>

              {!pipelineDone && (
                <div style={styles.small as React.CSSProperties}>
                  Finish all steps to enable downloads.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
