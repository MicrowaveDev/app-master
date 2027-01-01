import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync, execFileSync } from 'node:child_process'
import * as api from '@microwavedev/app-master/planning'

const cli = path.resolve(import.meta.dirname, 'planning/cli.js')
function sandbox(t) {
  const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "plan-")));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const file = path.join(cwd, "planning", "plans", "sample.json");
  function run(action, target = file, expected = 0) {
    const { status, stderr } = spawnSync(
      process.execPath,
      [cli, "plan", action, target],
      { cwd, encoding: "utf8" },
    );
    assert.equal(status, expected, stderr);
    return stderr;
  }
  run("new", "sample");
  const raw = fs.readFileSync(file, "utf8");
  const plan = JSON.parse(raw.replace(/\{\{[^}]+\}\}/g, "Filled"));
  const save = () => fs.writeFileSync(file, JSON.stringify(plan));
  return { run, file, plan, save };
}

test("a draft cannot pass or overwrite an existing plan", (t) => {
  const { run, file, save } = sandbox(t);
  assert.match(run("ready", file, 1), /placeholder/);
  save();
  run("new", "sample", 1);
  run("new", "../outside", 1);
  run("ready");
  fs.writeFileSync(file, "{");
  run("ready", file, 1);
});

test("ready requires ordered stages, complete tasks and requirement coverage", (t) => {
  const { run, file, plan, save } = sandbox(t);
  const original = structuredClone(plan.stages);
  for (const breakPlan of [
    (s) => s.reverse(),
    (s) => s.pop(),
    (s) => (s[1].tasks = []),
    (s) => (s[1].orchestration = "  "),
    (s) => (s[1].tasks[0].check = "partial {{placeholder}}"),
    (s) => s[1].tasks[0].refs.push("R9"),
    (s) => s[0].tasks.push({ ...s[0].tasks[0], refs: ["R2"] }),
    (s) => s[0].tasks.push(s[0].tasks[0]),
    (s) => (s[3].owner = "executor"),
  ]) {
    plan.stages = structuredClone(original);
    breakPlan(plan.stages);
    save();
    run("ready", file, 1);
  }
});

function preReview(base = "abcdef0") {
  return {
    base,
    verdict: "approved",
    risks: [],
    recommendations: [],
    files: ["planning/plans/sample.json", "code.js"].map((path) => ({
      path,
      change: "Add",
      check: "npm test",
    })),
  };
}

test("new creates one JSON and ready checks the structured file map", (t) => {
  const { file, plan, save, run } = sandbox(t);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ["sample.json"]);
  assert.equal(plan.preReview, null);
  assert.equal(plan.postReview, null);
  plan.stages[0].tasks[0].done = true;
  save();
  assert.match(run("ready", file, 1), /preReview/);
  plan.preReview = preReview();
  save();
  run("ready");
  for (const change of [
    (pre) => pre.files.push(pre.files[0]),
    (pre) => (pre.files = []),
    (pre) => (pre.files[0].path = "../outside"),
    (pre) => (pre.files[0].check = "TODO"),
    (pre) => (pre.verdict = "changes_requested"),
  ]) {
    plan.preReview = preReview();
    change(plan.preReview);
    save();
    assert.match(run("ready", file, 1), /preReview/);
  }
});

test("done requires every task and a positive review with evidence for each requirement", (t) => {
  const { run, file, plan, save } = sandbox(t);
  plan.preReview = preReview();
  plan.stages.splice(2, 0, structuredClone(plan.stages[1]));
  for (const s of plan.stages) {
    s.tasks[0].done = true;
  }
  save();
  run("ready");
  run("done", file, 1);
  plan.postReview = {
    plan: "1234567",
    commit: "abcdef0",
    verdict: "changes_requested",
    evidence: { R1: "test" },
  };
  save();
  run("done", file, 1);
  plan.postReview.verdict = "approved";
  delete plan.postReview.evidence.R1;
  save();
  run("done", file, 1);
  plan.postReview.evidence.R1 = "test";
  plan.stages[2].tasks[0].done = false;
  save();
  assert.match(run("done", file, 1), /requires done/);
  plan.stages[2].tasks[0].done = true;
  save();
  plan.preReview = null;
  save();
  assert.match(run("done", file, 1), /preReview/);
});

function history(t, report = true, corrupt) {
  const { run, file, plan, save } = sandbox(t);
  const cwd = path.resolve(path.dirname(file), "../..");
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const write = (name, body) => fs.writeFileSync(path.join(cwd, name), body);
  function commit(stage) {
    if (stage && stage === corrupt) {
      fs.writeFileSync(file, stage === "PLAN" ? "{" : "{}");
    } else {
      save();
    }
    git("add", ".");
    git("commit", "-qm", "step");
    return git("rev-parse", "HEAD");
  }
  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.test");
  git("config", "commit.gpgsign", "false");
  write("old.js", "old");
  write("planning/roadmap.json", JSON.stringify(graph()));
  git("add", "old.js", "planning/roadmap.json");
  git("commit", "-qm", "base");
  const original = git("rev-parse", "HEAD");
  if (corrupt === 'carry' || corrupt === 'renew') {
    write('code.js', 'earlier change')
    git('add', 'code.js')
    git('commit','-qm','earlier')
  }
  const base = git("rev-parse", "HEAD");
  if (["early", "late", "reverted"].includes(corrupt)) {
    commit();
  }
  if (corrupt === "late" || corrupt === "reverted") {
    write("code.js", "1");
    commit();
  }
  if (corrupt === "reverted") {
    fs.unlinkSync(path.join(cwd, "code.js"));
    commit();
  }
  plan.stages[0].tasks[0].done = true;
  if (report) {
    plan.preReview = preReview(base);
  }
  if (corrupt === 'renew') plan.preReview.prBase = original
  const approved = commit("PLAN");
  if (!report) {
    plan.preReview = preReview(base);
  }
  write("code.js", "1");
  for (const stage of plan.stages.slice(0, -1)) {
    stage.tasks[0].done = true;
  }
  const impl = commit("IMPL");
  plan.stages.at(-1).tasks[0].done = true;
  plan.postReview = {
    plan: approved,
    commit: impl,
    verdict: "approved",
    evidence: { R1: "test" },
  };
  commit();
  const fail = (reason) => assert.match(run("done", file, 1), reason);
  return { run, write, plan, commit, fail, cwd, git, original };
}

test("done checks commit ancestry and rejects a missing report", (t) => {
  const { plan, commit, fail } = history(t, false);
  fail(/PLAN.*preReview/);
  plan.postReview.commit = "a".repeat(40);
  const latest = commit();
  fail(/rev-parse/);
  const { base } = plan.preReview;
  plan.preReview.base = plan.postReview.plan;
  Object.assign(plan.postReview, { plan: base, commit: latest });
  commit();
  fail(/merge-base/);
});

test("done allows recorded review only and catches local and committed drift", (t) => {
  const { run, write, plan, commit, fail } = history(t);
  run("done");
  write("code.js", "2");
  fail(/git status/);
  const latest = commit();
  fail(/Stale review/);
  plan.postReview.commit = latest;
  plan.stages[0].tasks[0].check = "changed check";
  commit();
  fail(/contract changed/);
});

test("done requires reasons for both sides of a rename", (t) => {
  const { run, cwd, plan, commit, fail } = history(t);
  fs.renameSync(path.join(cwd, "code.js"), path.join(cwd, "other.js"));
  plan.postReview.commit = commit();
  commit();
  fail(/deviation for code.js/);
  plan.postReview.deviations = { "code.js": "renamed" };
  commit();
  fail(/deviation for other.js/);
  plan.postReview.deviations["other.js"] = "new name";
  commit();
  run("done");
});

test("done explains which historical plan needs repair", (t) => {
  for (const stage of ["PLAN", "IMPL"]) {
    const { fail } = history(t, true, stage);
    fail(
      new RegExp(
        stage + ".*git show .*planning/plans/sample.json",
      ),
    );
  }
});

test("done rejects changes to an approved map even when the paths still match", (t) => {
  const { plan, commit, fail } = history(t);
  plan.preReview.files[1].change = "Different scope";
  commit();
  fail(/contract changed/);
});

test("a draft committed before code cannot stand in for the first approved plan", (t) => {
  const { fail } = history(t, true, "late");
  fail(/before implementation/);
});

test("done rejects code reverted before initial approval", (t) => {
  history(t, true, "reverted").fail(/before implementation/);
});
function graph() {
  return {
    version: 1, project: 'Sample', milestones: [{ id: 'm', title: 'Release' }],
    items: ['a','b','c','d'].map((id, i) => ({
      id, title: id, milestone: 'm', module: i < 2 ? 'shared' : id,
      dependsOn: i === 3 ? ['a'] : [], plan: i === 0 ? 'plans/sample.json' : null
    }))
  }
}

test('invalid graph, malformed links and missing plans fail closed', t => {
  for (const edit of [
    (g) => g.version++,
    (g) => g.milestones.push(g.milestones[0]),
    (g) => g.items.push(g.items[0]),
    (g) => g.items[0].milestone = 'other',
    (g) => g.items[0].dependsOn = ['d'],
    (g) => g.items[0].dependsOn = ['a'],
    (g) => g.items[0].dependsOn = ['missing'],
    (g) => g.items[0].dependsOn = ['b','b'],
    (g) => g.items[0].plan = '../plans/sample.json',
    (g) => g.items[1].plan = g.items[0].plan
  ]) {
    const data = graph()
    edit(data)
    assert.throws(() => api.validateGraph(data))
  }
  const { file } = sandbox(t)
  const roadmap = path.join(path.dirname(file), '../roadmap.json')
  fs.writeFileSync(roadmap, JSON.stringify(graph()))
  assert.throws(() => api.validateRoadmap(roadmap), /placeholder/)
  fs.unlinkSync(file)
  assert.throws(() => api.validateRoadmap(roadmap), /ENOENT/)
})

test('JSON CLI resolves relative links, filters dependencies and avoids overlapping files', t => {
  const { file, plan, save } = sandbox(t)
  plan.preReview = preReview()
  save()
  const directory = path.dirname(file)
  const cwd = path.resolve(directory, '../..')
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  git('init','-q')
  git('-c','user.name=Test','-c','user.email=test@example.test','commit','--no-gpg-sign','--allow-empty','-qm','base')
  plan.preReview.base = git('rev-parse','HEAD')
  save()
  const data = graph()
  function cliJson(...args) {
    return JSON.parse(execFileSync(process.execPath, [cli, ...args, '--json'], {cwd, encoding:'utf8'}))
  }
  const write = () => fs.writeFileSync(path.join(cwd, 'planning/roadmap.json'), JSON.stringify(data))
  write()
  assert.equal(cliJson('roadmap','validate').valid,true)
  assert.deepEqual(cliJson('roadmap','next').map(r => r.id), ['a','b','c'])
  assert.deepEqual(cliJson('roadmap','parallel').map(r => r.id), ['a'])
  assert.equal(cliJson('requirements','search','CODE.js')[0].item, 'a')
  assert.equal(cliJson('requirements','search','R1','--plan',file)[0].id,'R1')
  data.items[2].plan = 'plans/other.json'
  plan.preReview.files[0].path = 'planning/plans/other.json'
  fs.writeFileSync(path.join(directory, 'other.json'), JSON.stringify(plan))
  write()
  assert.deepEqual(cliJson('roadmap','parallel').map(r => r.id), ['a'])
  const bad = spawnSync(process.execPath,[cli,'roadmap','status','--base','missing','--json'],{cwd})
  assert.equal(bad.status,1)
  assert.match(JSON.parse(bad.stdout).error,/rev-parse/)
})

test('review does not unblock until report lands, later work preserves historical evidence', t => {
  const { cwd, git, write, plan, commit } = history(t)
  const file = path.join(cwd,'planning/roadmap.json')
  const status = base => api.roadmapStatus(file,{base}).items
  assert.equal(status()[0].status,'reviewed')
  assert.equal(status(plan.postReview.commit)[0].status,'reviewed')
  assert.deepEqual(status(plan.postReview.commit)[3].blockedBy,['a'])
  const report = git('rev-parse','HEAD')
  assert.equal(status(report)[0].status,'landed')
  assert.deepEqual(status(report)[3].blockedBy,[])
  write('later.js','2')
  commit()
  assert.equal(status()[0].status,'stale')
  assert.equal(status('HEAD')[0].status,'landed')
})

test('unknown evidence and stale deviations fail', t => {
  const { plan, commit, fail } = history(t)
  plan.postReview.evidence.R2 = 'extra'
  commit()
  fail(/Unknown evidence/)
  delete plan.postReview.evidence.R2
  plan.postReview.deviations = {'code.js':'already mapped'}
  commit()
  fail(/Obsolete deviation/)
})

test('invalid API slugs never create a directory', t => {
  const { file } = sandbox(t)
  const dir = path.join(path.dirname(file), 'new')
  for (const value of [undefined, null, false, 1, ['abc']]) {
    assert.throws(() => api.createPlan(value, dir), /slug/)
    assert.equal(fs.existsSync(dir), false)
  }
})

test('landed items cannot bypass unlanded ancestors in either document order', t => {
  const { cwd } = history(t)
  const file = path.join(cwd, 'planning/roadmap.json')
  const data = graph()
  data.items[0].dependsOn = ['b']
  const options = { base: 'HEAD' }
  for (const items of [data.items, [...data.items].reverse()]) {
    fs.writeFileSync(file, JSON.stringify({ ...data, items }))
    const rows = api.roadmapStatus(file, options).items
    assert.equal(rows.find(i => i.id === 'a').status, 'landed')
    assert.deepEqual(rows.find(i => i.id === 'd').blockedBy, ['a'])
    for (const select of [api.nextItems, api.parallelItems]) {
      assert.ok(!select(file, options).some(i => i.id === 'd'))
    }
  }
})

function registry(t) {
  const box = sandbox(t)
  box.save()
  const root = path.resolve(path.dirname(box.file), '../..')
  const write = (name, data) => fs.writeFileSync(path.join(root, name), JSON.stringify(data))
  const modules = [{ id: 'listApp', path: '.' }]
  write('modules.json', { version: 1, modules })
  fs.mkdirSync(path.join(root, 'specs'))
  const ref = 'listApp/list/R1'
  const spec = { version: 1, id: 'list', title: 'Export', status: 'accepted',
    requirements: [{ id: 'R1', text: 'Write CSV', check: 'Read CSV', links: ['listApp/decisions/D2'] }] }
  const decisions = [
    { id: 'D1', text: 'Use plain text', rationale: 'Simple', status: 'superseded' },
    { id: 'D2', text: 'Use CSV', rationale: 'Portable', status: 'proposed', supersedes: 'listApp/decisions/D1' }
  ]
  write('specs/list.json', spec)
  write('specs/decisions.json', { version: 1, decisions })
  const file = path.join(root, 'planning/roadmap.json')
  const data = graph()
  Object.assign(data.items[1], { refs: [ref], parent: 'c', issue: '#15' })
  Object.assign(data.items[2], { kind: 'epic' })
  write('planning/roadmap.json', data)
  return { ...box, root, ref, spec, decisions, modules, write, data, roadmap: file }
}

test('registry, draft, unplanned search, epic and reverse impact', t => {
  const { root, ref, roadmap, spec, modules, write, data } = registry(t)
  assert.deepEqual(api.discoverModules(root), ['.'])
  assert.deepEqual(api.impact(ref, roadmap).items, ['b','c'])
  assert.equal(api.searchRequirements('CSV', roadmap).find(r => r.item === 'b').plan, null)
  assert.equal(api.taskContext('b', roadmap).item.action, 'decide')
  assert.deepEqual(api.readyItems(roadmap), [])
  assert.deepEqual(api.reviewItems(roadmap).map(i => i.id), ['a'])
  delete data.items[1].parent
  write('planning/roadmap.json', data)
  assert.equal(api.breakdownItems(roadmap)[0].id, 'c')
  spec.requirements[0].links = ['missing']
  write('specs/list.json', spec)
  assert.throws(() => api.loadSpecifications(root), /Unknown link/)
  api.createSpec('listApp/other', root)
  assert.throws(() => api.createSpec('listApp/other', root), /EEXIST/)
  for (const bad of [[...modules, ...modules], [{ id: 'x', path: '../escape' }], [{id:'x',path:'.',specs:'a/../b'}]]) {
    write('modules.json', { version: 1, modules: bad })
    assert.throws(() => api.listModules(root))
  }
  write('modules.json', { version: 1, modules })
  fs.symlinkSync('list.json', path.join(root, 'specs/link.json'))
  assert.throws(() => api.loadSpecifications(root), /Symlink/)
})

test('imported approvals, proposed decisions, supersession, stale review and repair', t => {
  const { root, roadmap, plan, ref, save, decisions, write, spec } = registry(t)
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim()
  git('init','-q')
  function approve() {
    git('add','modules.json','specs')
    git('-c','user.name=Test','-c','user.email=test@example.test','commit','--no-gpg-sign','-qm','criteria')
    plan.preReview = preReview(git('rev-parse','HEAD'))
    save()
  }
  plan.stages[0].tasks = [{ refs: ['R1'], spec: ref, done: true }]
  approve()
  assert.equal(api.taskContext('a', roadmap).item.action, 'decide')
  decisions[1].status = 'accepted'
  write('specs/decisions.json', { version: 1, decisions })
  assert.equal(api.reviewItems(roadmap)[0].status, 'stale')
  approve()
  assert.equal(api.readyItems(roadmap)[0].action, 'implement')
  spec.status = 'proposed'
  write('specs/list.json', spec)
  approve()
  assert.equal(api.readyItems(roadmap).length, 0)
  plan.preReview.verdict = 'changes_requested'
  plan.stages[0].tasks[0].done = false
  save()
  assert.equal(api.reviewItems(roadmap)[0].action, 'repair')
  assert.deepEqual(api.parallelItems(roadmap), [])
})

test('current PR coverage fails on an unplanned product change', t => {
  const { cwd, plan, write, git } = history(t)
  const file = path.join(cwd, 'planning/roadmap.json')
  const options = { base: plan.preReview.base }
  assert.equal(api.checkCoverage(file, options).item, 'a')
  write('extra.js', 'unplanned')
  git('add','extra.js')
  git('commit','-qm','unplanned')
  assert.throws(() => api.checkCoverage(file, options), /reviewed plan/)
  assert.deepEqual(api.readyItems(file, options), [])
})

test('earlier edits to a mapped path require explicit whole-PR renewal', t => {
  for (const kind of ['carry','renew']) {
    const { cwd, original } = history(t, true, kind)
    const verify = () => api.checkCoverage(path.join(cwd,'planning/roadmap.json'), { base: original })
    if (kind === 'carry') assert.throws(verify, /reviewed plan/)
    else assert.equal(verify().item, 'a')
  }
})

test('spec review hands off the packaged guide without granting approval', t => {
  const { root } = registry(t)
  const guide = 'playbooks/specification-review.md'
  const instructions = fs.readFileSync(path.join(import.meta.dirname, guide), 'utf8').trimEnd()
  const run = (...args) => execFileSync(process.execPath, [cli, 'spec', 'review', ...args],
    { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trimEnd()
  assert.equal(run(), instructions)
  assert.deepEqual(JSON.parse(run('--json')), { guide, instructions, delta: null })
  assert.throws(() => run('unexpected'), /spec review/)
  assert.throws(() => run('--plan', 'other'), /spec review/)
})

test('spec review exposes omitted guarantees, status changes and uncommitted additions', t => {
  const { root, spec, ref, write, decisions } = registry(t)
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  const run = (...args) => execFileSync(process.execPath, [cli, 'spec', 'review', '--base', ...args],
    { cwd: root, encoding: 'utf8', stdio: 'pipe' })
  const delta = base => JSON.parse(run(base, '--json')).delta
  git('init', '-q')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.test')
  git('config', 'commit.gpgsign', 'false')
  git('commit', '--allow-empty', '-qm', 'no registry')
  const first = delta('HEAD')
  assert.equal(first.base, git('rev-parse', 'HEAD'))
  assert.equal(first.candidate, 'working-tree')
  assert.equal(first.changes.length, 3)
  assert.ok(first.changes.every(row => row.before === null && row.after.ref === row.ref))
  git('add', 'modules.json', 'specs')
  git('commit', '-qm', 'original guarantees')
  assert.deepEqual(delta('HEAD').changes, [])
  decisions[1].status = 'accepted'
  write('specs/decisions.json', { version: 1, decisions })
  spec.requirements[0].id = 'R2'
  write('specs/list.json', spec)
  const before = git('status', '--porcelain')
  const changes = delta('HEAD').changes
  assert.equal(changes.length, 3)
  const decision = changes.find(row => row.ref.endsWith('/D2'))
  assert.equal(decision.before.status, 'proposed')
  assert.equal(decision.after.status, 'accepted')
  assert.equal(changes.find(row => row.ref === ref).after, null)
  assert.equal(changes.find(row => row.ref.endsWith('/R2')).before, null)
  assert.match(run('HEAD'), /listApp\/list\/R1/)
  assert.equal(git('status', '--porcelain'), before)
  fs.unlinkSync(path.join(root, 'modules.json'))
  assert.ok(delta('HEAD').changes.every(row => row.after === null))
  function rejected(base, pattern) {
    assert.throws(() => delta(base), error =>
      error.status === 1 && pattern.test(JSON.parse(error.stdout).error))
  }
  rejected('unknown-revision', /Git rev-parse/)
  write('modules.json', null)
  rejected('HEAD', /Invalid JSON/)
  git('commit', '-qam', 'malformed registry')
  fs.unlinkSync(path.join(root, 'modules.json'))
  rejected('HEAD', /Invalid JSON document modules[.]json/)
})
