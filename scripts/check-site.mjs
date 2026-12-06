/** Validate static routes, fragments, project metadata, and progressive content. */
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { readProjects } from './project-data.mjs';
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
// Validate maintained portfolio routes, independently of unrelated staged changes.
// Legacy coursework pages may remain in Git history or in a deployment checkout.
const projects=await readProjects();
const routes=['index.html','about/index.html','projects/index.html','resume/index.html','contact/index.html',
  ...projects.filter(p=>p.featuredOrder!==null).map(p=>`projects/${p.slug}/index.html`)];
const files=routes.map(route=>resolve(root,route));
const contents = new Map(await Promise.all(files.map(async file => [file,await readFile(file,'utf8')])));
let links = 0;
const referenced = new Set();
for (const [file, html] of contents) {
  const name = relative(root,file);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,`Duplicate IDs: ${name}`);
  assert.equal([...html.matchAll(/<h1\b/g)].length,1,`One h1 required: ${name}`);
  assert.match(html,/<html lang="en">/,`Document language required: ${name}`);
  assert.match(html,/<title>[^<]+<\/title>/,`Page title required: ${name}`);
  assert.match(html,/<meta name="viewport"/,`Responsive viewport required: ${name}`);
  assert.match(html,/<meta name="description" content="[^"]+"/,`Description required: ${name}`);
  if (name !== 'contact/index.html') assert.match(html,/<nav[^>]+aria-label="Main navigation"/,`Static navigation required: ${name}`);
  assert.match(html,/<main id="main"/,`Main landmark required: ${name}`);
  for (const match of html.matchAll(/\baria-(?:labelledby|describedby|controls)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.includes(id), `Missing accessibility reference: ${name}: ${id}`);
  }
  for (const match of html.matchAll(/<img\b[^>]*>/g)) assert.match(match[0],/\balt="[^"]*"/,`Image alternative required: ${name}`);
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const value = match[1].replace(/&amp;/g,'&');
    if (/^(?:https?:|mailto:|data:)/.test(value)) continue;
    assert.ok(!value.startsWith('/'),`Link must support the Pages base path: ${name}: ${value}`);
    const [path,hash] = value.split('#');
    let target = path ? resolve(dirname(file),decodeURIComponent(path.split('?')[0])) : file;
    assert.ok((target === root || target.startsWith(root + '/')),`Link escapes site: ${value}`);
    let info;
    try { info = await stat(target); } catch { assert.fail(`Missing target: ${name}: ${value}`); }
    if (info.isDirectory()) target=resolve(target,'index.html');
    await stat(target);
    referenced.add(target);
    if (hash) {
      const targetHTML=contents.get(target) ?? await readFile(target,'utf8');
      assert.ok(targetHTML.includes(`id="${hash}"`),`Missing fragment: ${name}: ${value}`);
    }
    links++;
  }
  for (const match of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) assert.match(match[0],/rel="[^"]*noopener/,`New tab needs noopener: ${name}`);
}
assert.equal(projects.length,6);
assert.equal(projects.filter(p=>p.featuredOrder!==null).length,3);
for(const p of projects) {
  if(p.featuredOrder!==null) assert.ok(contents.has(resolve(root,'projects',p.slug,'index.html')));
}
const home=contents.get(resolve(root,'index.html'));
const about=contents.get(resolve(root,'about/index.html'));
const resume=contents.get(resolve(root,'resume/index.html'));
const index=contents.get(resolve(root,'projects/index.html'));
assert.equal([...home.matchAll(/data-project=/g)].length,3);
assert.equal([...index.matchAll(/data-project=/g)].length,6);
assert.match(about,/Associate Quantitative Analyst/);
assert.match(about,/Sep 2025 — Sep 2026/);
assert.equal([...about.matchAll(/<details class="hobby-album(?: |")/g)].length,4,'About has four hobby albums.');
for (const title of ['Crochet &amp; Knitting','Photography','Journaling','My Cats']) {
  assert.ok(about.includes(`<span class="album-title">${title}</span>`),`Missing hobby album: ${title}`);
}
assert.match(about,/<dialog id="album-dialog"[^>]+aria-labelledby="album-dialog-title"/,'Album spreads use a labelled dialog.');
assert.match(about,/class="album-dialog-close"[^>]+aria-label="Close album"/);
assert.match(about,/class="portrait-paper"/);
assert.match(resume,/Cognitive Science Summer Scholar/);
assert.match(resume,/170K\+ hours of battery telemetry/);
assert.equal([...about.matchAll(/class="experience-item"/g)].length,4,'About has four compact roles.');
assert.ok(!/experience-list|portrait-paper|personal-section/.test(home),'Biography and employment belong on About.');
assert.ok(!home.includes('card-lead'),'Featured projects have equal weight.');
assert.ok(!/Data portfolio|Open to opportunities/.test(home),'Home should keep the minimal introduction.');
assert.match(home,/<a[^>]+href="projects\/">View projects/,'View projects opens the project directory.');
assert.match(about,/<section id="contact"/,'Contact details belong on About.');
assert.match(about,/class="contact-methods"/);
assert.match(contents.get(resolve(root,'contact/index.html')),/<meta http-equiv="refresh" content="0; url=\.\.\/about\/#contact">/,'Preserve the old contact route.');
for (const [file,html] of contents) {
 if (relative(root,file) === 'contact/index.html') continue;
 const nav=html.match(/<nav id="primary-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
 assert.ok(nav,`Navigation required: ${relative(root,file)}`);
 assert.deepEqual([...nav.matchAll(/<a[^>]*>([^<]+)<\/a>/g)].map(match=>match[1]),['Home','About','Projects','Resume']);
 assert.equal([...nav.matchAll(/aria-current="page"/g)].length,1,'Each page has one active navigation link.');
 assert.match(html,/<button id="theme-toggle"[^>]+type="button"/,'Theme uses an accessible icon button.');
 assert.ok(!html.includes('theme-selector'),'Remove the theme dropdown.');
}
assert.match(index,/id="empty-results"/);
assert.match(index,/<form[^>]+hidden/);
assert.ok(!home.includes('id="about"'),'About is a separate page.');
assert.ok(![...contents.values()].some(html=>/href="(?:\.\.\/)*#about"/.test(html)),'About navigation must use its separate route.');
for (const route of ['index.html','resume/index.html']) {
  assert.match(contents.get(resolve(root,route)), /<a[^>]+href="[^"]*files\/Cecilia_Lin_Resume\.pdf"[^>]+download="Cecilia_Lin_Resume\.pdf"/, `Downloadable resume required: ${route}`);
}
assert.ok((await readFile(resolve(root,'files/Cecilia_Lin_Resume.pdf'))).subarray(0,5).equals(Buffer.from('%PDF-')),'Resume must be a PDF.');
const css=await readFile(resolve(root,'style.css'),'utf8');
for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
 if (/^(https?:|data:|#)/.test(match[1])) continue;
 const target = resolve(root,match[1]);
 await stat(target);
 referenced.add(target);
}
// Module-relative assets are loaded lazily by the mascot.
for (const name of await readdir(resolve(root, 'mascot'))) {
 if (!name.endsWith('.mjs')) continue;
 const file = resolve(root, 'mascot', name);
 const source = await readFile(file, 'utf8');
 for (const match of source.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g)) {
  const target = resolve(dirname(file), match[1]);
  await stat(target);
  referenced.add(target);
 }
}
// Every shipped illustration must be referenced by maintained code.
async function checkImages(directory) {
 for (const entry of await readdir(directory,{withFileTypes:true})) {
  const file=resolve(directory,entry.name);
  if (entry.isDirectory()) await checkImages(file);
  else if (entry.isFile()) assert.ok(referenced.has(file),`Unreferenced image: ${relative(root,file)}`);
 }
}
await checkImages(resolve(root,'images'));
console.log(`Passed: ${files.length - 1} pages and a contact redirect, ${links} local links/assets/fragments, shared navigation, six projects, three case-study routes, and image references.`);
