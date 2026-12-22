/*
 * export-profile.mjs - turns the website's content into the text that Leo reads.
 *
 * THE IDEA
 *   Your resume details live in ONE place: src/data.js. This script reads that file and
 *   writes backend/knowledge/profile.md, a plain-text copy that the chatbot (Leo) answers
 *   from. So when you change data.js, Leo can learn the same change in one step, and the
 *   website and the chatbot never disagree.
 *
 * RUN IT (from the frontend/ folder)
 *   npm run export:profile               write the file
 *   npm run export:profile -- --check    only compare; exit code 1 if the file is out of date
 *
 * WHEN
 *   After you edit src/data.js. Then commit and push: Render redeploys the backend, and
 *   the backend loads the new profile when it starts.
 *
 * WHERE DO OTHER FACTS GO?
 *   Facts that are NOT on the website (project details you would only say in an interview)
 *   go in backend/knowledge/about-me.md, which you edit by hand. That file is where Leo gets
 *   his depth: your story, your strengths and example answers, in your own words.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { AGENTS, CCL, CERTS, EDU, JOURNEY, ME, ORDER, ROLES, STATS, WORK } from '../src/data.js';

// Where the output goes. This file lives in frontend/scripts/, so two folders up is the repo root.
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../../backend/knowledge/profile.md');

// ── Small helpers ─────────────────────────────────────────────────────────────

// Split "AWS (S3, EC2, IAM), Azure" at the commas OUTSIDE brackets, so that
// "AWS (S3, EC2, IAM)" stays in one piece. (A comma is skipped when a ")" follows it
// before any "(" does, which means it sits inside brackets.)
const splitSkills = (csv) =>
  csv.split(/,\s*(?![^()]*\))/).map((s) => s.trim()).filter(Boolean);

// Every role in data.js has its own skills list, and the same skill shows up again and again,
// even under different labels ("Backend" and "Web and APIs" both list FastAPI). A tidy list
// gives Leo a cleaner answer to "what are his skills?", so we keep each skill ONCE, under the
// first label that mentions it, and drop any label that ends up empty.
// "AWS (S3, EC2, IAM)" and "AWS" count as the same skill (we compare the part before any "("),
// and the more detailed spelling wins.
function skillLines() {
  const groups = new Map(); // "Languages" -> ["Python", "SQL", ...]
  const placed = new Map(); // "python" -> { label, at } : where that skill is stored
  for (const id of ORDER) {
    for (const [label, csv] of ROLES[id].skills) {
      for (const skill of splitSkills(csv)) {
        const key = skill.replace(/\s*\(.*$/, '').toLowerCase();
        const known = placed.get(key);
        if (known) {
          const stored = groups.get(known.label);
          if (skill.length > stored[known.at].length) stored[known.at] = skill;
          continue;
        }
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(skill);
        placed.set(key, { label, at: groups.get(label).length - 1 });
      }
    }
  }
  return [...groups].map(([label, skills]) => `- ${label}: ${skills.join(', ')}`);
}

// ── Build the text ────────────────────────────────────────────────────────────

const lines = [
  '<!--',
  '  GENERATED FILE - do not edit by hand.',
  '  Source: frontend/src/data.js     Command: cd frontend && npm run export:profile',
  '  To tell Leo more about you, in your own words, edit about-me.md instead.',
  '-->',
  '',
  `# Profile of ${ME.name}`,
];

// Add one titled section: a blank line, "## Title", then the bullet lines.
const section = (title, body) => lines.push('', `## ${title}`, ...body);

section('Basics', [`- Name: ${ME.name}`, `- Based in: ${ME.loc}`]);

// Contact details. A value you have left empty in data.js is skipped, so Leo never reads out a
// line like "Phone:" with nothing after it. To keep a detail away from Leo, empty it in data.js
// and run this script again.
const contact = [
  ['Email', ME.email],
  ['Phone', ME.phone],
  ['LinkedIn', ME.linkedinUrl],
  ['GitHub', ME.githubUrl],
]
  .filter(([, value]) => value)
  .map(([label, value]) => `- ${label}: ${value}`);
if (contact.length) section('Contact', contact);

section(
  'How Anshu describes his work, one summary per role he is presented for (written in the first person)',
  ORDER.map((id) => `- For the role "${ROLES[id].head}" (${ROLES[id].sub}): ${ROLES[id].summary}`),
);

section('Timeline', JOURNEY.map((j) => `- ${j.when}: ${j.what}. ${j.note}`));

// On the site each of these is a big number followed by its label, so we write them the same
// way round: "10 certifications, 3 at Associate level".
section(
  'Headline numbers shown on the site',
  STATS.map((s) => `- ${s.text ?? s.to} ${s.label}`),
);

section(
  'Current project work at TCS (Data and AI Platform Project)',
  WORK.map((w) => `- ${w.t}: ${w.d} Headline: ${w.r}.`),
);

section(
  'Nexora: an AI tool that modernises legacy code, built with three agents',
  AGENTS.map((a) => `- ${a.n} (${a.short}): ${a.d}`),
);

section(
  'Projects from his internship at Central Coalfields Limited (CCL)',
  CCL.map((c) => `- ${c.n}: ${c.d}`),
);

section('Skills', skillLines());

section(
  `Certifications (${CERTS.length})`,
  CERTS.map((c) => `- ${c.n} (issuer: ${c.vendor}; level: ${c.l})`),
);

section(
  'Education',
  EDU.map((e) => `- ${e.degree}, ${e.college}, ${e.years}, ${e.score}`),
);

const text = lines.join('\n') + '\n';

// ── Write it (or, with --check, only compare) ─────────────────────────────────

const shown = path.relative(process.cwd(), OUT) || OUT;

if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (current === text) {
    console.log(`profile.md is up to date (${shown}).`);
  } else {
    console.error(`profile.md is OUT OF DATE. Run:  npm run export:profile`);
    process.exitCode = 1;
  }
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text, 'utf8');
  // A token is roughly 4 characters of English, so this is a rough size for Leo's prompt.
  console.log(`Wrote ${shown}: ${text.length} characters, about ${Math.round(text.length / 4)} tokens.`);
}
