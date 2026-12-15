#!/usr/bin/env node
/**
 * HTTP smoke test for the Web MVP.
 * Requires a running server: pnpm start (or pnpm dev).
 * Usage: BASE_URL=http://127.0.0.1:3000 node scripts/smoke.mjs
 */

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const origin = new URL(base).origin;
const DEMO_PASSWORD = "demo1234";

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT: ${message}`);
}

class Client {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  storeCookies(response) {
    const list =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];
    for (const raw of list) {
      const first = raw.split(";")[0];
      const index = first.indexOf("=");
      if (index < 0) continue;
      const name = first.slice(0, index).trim();
      const value = first.slice(index + 1).trim();
      if (!value || /max-age=0/i.test(raw)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(path, { method = "GET", body, headers = {} } = {}) {
    const nextHeaders = { ...headers };
    if (this.cookies.size > 0) nextHeaders.Cookie = this.cookieHeader();
    if (method !== "GET" && method !== "HEAD") {
      nextHeaders.Origin = origin;
      if (body !== undefined) nextHeaders["Content-Type"] = "application/json";
    }
    const response = await fetch(`${base}${path}`, {
      method,
      headers: nextHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "follow",
    });
    this.storeCookies(response);
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // page / non-JSON
    }
    return { response, text, json };
  }

  async login(email) {
    const result = await this.request("/api/auth/login", {
      method: "POST",
      body: { email, password: DEMO_PASSWORD },
    });
    assert(result.response.status === 200, `${this.name} login status ${result.response.status}`);
    assert(result.response.headers.get("set-cookie")?.includes("pi_session="), "session cookie set");
    return result;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const publicClient = new Client("public");
  const loginPage = await publicClient.request("/login");
  assert(loginPage.response.status === 200, "login page 200");
  assert(loginPage.text.includes("登录工作区"), "login page renders");
  const csp = loginPage.response.headers.get("content-security-policy") ?? "";
  assert(csp.includes("frame-ancestors 'none'"), "CSP frame-ancestors");
  assert(csp.includes("default-src 'self'"), "CSP default-src");
  assert(loginPage.response.headers.get("x-content-type-options") === "nosniff", "nosniff");
  assert(loginPage.response.headers.get("x-frame-options") === "DENY", "X-Frame-Options");
  console.log("✓ login page + security headers");

  const badOrigin = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://evil.example" },
    body: JSON.stringify({ email: "dev@acme.test", password: DEMO_PASSWORD }),
  });
  assert(badOrigin.status === 403, `bad origin rejected (got ${badOrigin.status})`);
  console.log("✓ cross-origin login rejected (403)");

  const dev = new Client("dev");
  await dev.login("dev@acme.test");
  const projectsResult = await dev.request("/api/projects");
  assert(projectsResult.response.status === 200, "projects api 200");
  const projects = projectsResult.json?.data ?? [];
  const project = projects.find((p) => p.name.includes("Calculator") && p.role === "executor");
  assert(project, "dev has calculator project");
  assert(project.baseline_version === "v1", "baseline v1");
  console.log("✓ dev login + project access");

  const dashboard = await dev.request("/");
  assert(dashboard.response.status === 200, "dashboard 200");
  assert(dashboard.text.includes("工作台"), "dashboard renders");
  assert(dashboard.text.includes("周若溪"), "dashboard shows user");
  const projectPage = await dev.request(`/projects/${project.id}`);
  assert(projectPage.response.status === 200, "project page 200");
  assert(projectPage.text.includes("项目任务"), "project page renders tasks");
  console.log("✓ dashboard + project page render");

  const createResult = await dev.request(`/api/projects/${project.id}/tasks`, {
    method: "POST",
    body: {
      title: "Smoke：修复 calculator 加法并检查",
      goal: "请修复 `add` 函数，使 node --test 通过。",
      scenario: "fix",
    },
  });
  assert(createResult.response.status === 201, `create task 201 (got ${createResult.response.status})`);
  const taskId = createResult.json?.data?.taskId;
  assert(typeof taskId === "string" && taskId.startsWith("tsk_"), "task id returned");
  console.log(`✓ task created (${taskId.slice(0, 12)}…)`);

  const queuedCreate = await dev.request(`/api/projects/${project.id}/tasks`, {
    method: "POST",
    body: {
      title: "Smoke：租户内排队验证",
      goal: "第二个任务应在第一个任务释放租户并发槽后执行。",
      scenario: "fix",
    },
  });
  assert(queuedCreate.response.status === 201, "second task created 201");
  const queuedTaskId = queuedCreate.json?.data?.taskId;
  assert(typeof queuedTaskId === "string", "queued task id returned");
  const queuedSnapshot = await dev.request(`/api/tasks/${queuedTaskId}`);
  assert(
    queuedSnapshot.json?.data?.run?.status === "queued",
    `second task queued while tenant slot is busy (got ${queuedSnapshot.json?.data?.run?.status})`,
  );
  console.log("✓ per-tenant concurrency 1 queues the second task");

  let detail = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const polled = await dev.request(`/api/tasks/${taskId}`);
    assert(polled.response.status === 200, "task api 200 while polling");
    detail = polled.json?.data;
    if (detail?.run?.status === "completed" || detail?.run?.status === "failed") break;
    await wait(500);
  }
  assert(detail?.run?.status === "completed", `run completed (got ${detail?.run?.status})`);
  assert(detail.checks.length === 1, "one check recorded");
  assert(detail.checks[0].verdict === "passed", "check passed");
  assert(detail.checks[0].exit_code === 0, "check exit code 0");
  assert(detail.events.length >= 6, "run events recorded");
  const diffArtifact = detail.artifacts.find((a) => a.kind === "diff");
  assert(diffArtifact, "diff artifact exists");
  const diffDownload = await dev.request(`/api/artifacts/${diffArtifact.id}/download`);
  assert(diffDownload.response.status === 200, "owner can download diff");
  assert(diffDownload.text.includes("return a + b"), "diff content contains fix");
  console.log("✓ demo engine completed with passed check + real diff + events");

  let queuedDetail = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const polled = await dev.request(`/api/tasks/${queuedTaskId}`);
    queuedDetail = polled.json?.data;
    if (queuedDetail?.run?.status === "completed" || queuedDetail?.run?.status === "failed") {
      break;
    }
    await wait(500);
  }
  assert(queuedDetail?.run?.status === "completed", "queued task eventually completed");
  assert(queuedDetail.checks?.[0]?.verdict === "passed", "queued task check passed");
  console.log("✓ queued task ran after slot freed");

  const taskPage = await dev.request(`/tasks/${taskId}`);
  assert(taskPage.response.status === 200, "task page 200");
  assert(taskPage.text.includes("运行时间线"), "task page has timeline");
  assert(taskPage.text.includes("代码差异"), "task page has diff section");
  assert(taskPage.text.includes("接受结果"), "owner sees acceptance actions");
  console.log("✓ task page renders timeline + diff + acceptance panel");

  const accept = await dev.request(`/api/tasks/${taskId}/acceptance`, {
    method: "PATCH",
    body: { status: "accepted" },
  });
  assert(accept.response.status === 200, "accept 200");
  const adopt = await dev.request(`/api/tasks/${taskId}/adoption`, {
    method: "PATCH",
    body: { status: "adopted", note: "smoke verified" },
  });
  assert(adopt.response.status === 200, "adoption 200");
  const afterAccept = await dev.request(`/api/tasks/${taskId}`);
  assert(afterAccept.json?.data?.task?.acceptance_status === "accepted", "acceptance persisted");
  assert(afterAccept.json?.data?.task?.adoption_status === "adopted", "adoption persisted");
  console.log("✓ accept + adoption persisted");

  const viewer = new Client("viewer");
  await viewer.login("viewer@acme.test");
  const viewerBefore = await viewer.request(`/api/tasks/${taskId}`);
  assert(viewerBefore.response.status === 404, "private task hidden from viewer");
  const viewerPageBefore = await viewer.request(`/tasks/${taskId}`);
  assert(viewerPageBefore.response.status === 404, "private task page 404 for viewer");
  const viewerCreate = await viewer.request(`/api/projects/${project.id}/tasks`, {
    method: "POST",
    body: { title: "forbidden", goal: "forbidden", scenario: "fix" },
  });
  assert(viewerCreate.response.status === 403, "viewer cannot create task");
  console.log("✓ viewer cannot see private task or create a task");

  const viewerMember = detail.members.find((member) => member.email === "viewer@acme.test");
  assert(viewerMember, "viewer is a project member");
  const share = await dev.request(`/api/tasks/${taskId}/shares`, {
    method: "POST",
    body: { userId: viewerMember.user_id },
  });
  assert(share.response.status === 200, "share 200");
  const viewerAfter = await viewer.request(`/api/tasks/${taskId}`);
  assert(viewerAfter.response.status === 200, "shared task visible to viewer");
  const viewerArtifact = await viewer.request(`/api/artifacts/${diffArtifact.id}/download`);
  assert(viewerArtifact.response.status === 200, "shared member can download artifact");
  const viewerAccept = await viewer.request(`/api/tasks/${taskId}/acceptance`, {
    method: "PATCH",
    body: { status: "returned", reason: "should be forbidden" },
  });
  assert(viewerAccept.response.status === 403, "shared member cannot accept/return");
  const viewerPageAfter = await viewer.request(`/tasks/${taskId}`);
  assert(viewerPageAfter.response.status === 200, "shared task page visible");
  assert(viewerPageAfter.text.includes("共享给我"), "task page marks shared read-only");
  console.log("✓ share grants read-only access; viewer cannot accept/return");

  const unshare = await dev.request(`/api/tasks/${taskId}/shares/${viewerMember.user_id}`, {
    method: "DELETE",
  });
  assert(unshare.response.status === 200, "unshare 200");
  const viewerGone = await viewer.request(`/api/tasks/${taskId}`);
  assert(viewerGone.response.status === 404, "unshared task hidden again");
  const viewerArtifactGone = await viewer.request(`/api/artifacts/${diffArtifact.id}/download`);
  assert(viewerArtifactGone.response.status === 404, "unshared artifact hidden again");
  console.log("✓ unshare revokes task + artifact access");

  const beta = new Client("beta-admin");
  await beta.login("admin@beta.test");
  const betaTask = await beta.request(`/api/tasks/${taskId}`);
  assert(betaTask.response.status === 404, "cross-tenant task hidden");
  const betaProject = await beta.request(`/projects/${project.id}`);
  assert(betaProject.response.status === 404, "cross-tenant project hidden");
  const betaProjectsResult = await beta.request("/api/projects");
  const betaProjects = betaProjectsResult.json?.data ?? [];
  assert(
    betaProjects.every((p) => !p.name.includes("Calculator 示例项目") || p.name.includes("Beta")),
    "tenant project list isolated",
  );
  console.log("✓ tenant isolation holds for tasks and projects");

  const acmeAdmin = new Client("acme-admin");
  await acmeAdmin.login("admin@acme.test");
  const newProjectResult = await acmeAdmin.request("/api/projects", {
    method: "POST",
    body: { name: "Smoke 项目", description: "member management smoke" },
  });
  assert(
    newProjectResult.response.status === 201,
    `admin creates project (got ${newProjectResult.response.status})`,
  );
  const smokeProjectId = newProjectResult.json?.data?.projectId;
  assert(typeof smokeProjectId === "string", "project id returned");
  const devId = detail.owner.id;
  assert(typeof devId === "string", "dev user id available");
  const added = await acmeAdmin.request(`/api/projects/${smokeProjectId}/members`, {
    method: "POST",
    body: { userId: devId, role: "viewer" },
  });
  assert(added.response.status === 200, `admin adds member (got ${added.response.status})`);
  const viewerCannotAdd = await viewer.request(`/api/projects/${smokeProjectId}/members`, {
    method: "POST",
    body: { userId: viewerMember.user_id, role: "viewer" },
  });
  assert(viewerCannotAdd.response.status === 403, "viewer cannot manage project members");
  const removed = await acmeAdmin.request(
    `/api/projects/${smokeProjectId}/members/${devId}`,
    { method: "DELETE" },
  );
  assert(removed.response.status === 200, `admin removes member (got ${removed.response.status})`);
  console.log("✓ admin project create + member add/remove; viewer cannot manage members");

  console.log("\nSMOKE OK — Web MVP core flows verified.");
}

main().catch((error) => {
  console.error("\nSMOKE FAILED —", error.message);
  process.exitCode = 1;
});
