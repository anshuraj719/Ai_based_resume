/*
 * Skills.jsx - the skills section. The tags change with the picked role and can be searched.
 *
 *   * The groups and tags come from ROLES[role].skills in data.js, so picking another role
 *     in the hero changes this list too.
 *   * Typing in the search box dims the tags that do not match, instead of removing them,
 *     so the layout does not jump while you type.
 *
 * TRY IT: pick a role, then type "aws" in the box. Every tag that does not contain it fades.
 */

import { useState } from 'react';
import { ROLES } from '../data.js';
import { Section } from './ui.jsx';

// Split on commas that are not inside brackets, so "AWS (S3, EC2, IAM)" stays as one tag.
const SPLIT = /, (?![^(]*\))/;

// Skills: `role` is the picked role (it comes from App.jsx).
export default function Skills({ role }) {
  const [query, setQuery] = useState('');
  const r = ROLES[role];

  // What was typed, trimmed and lower-cased, so the match ignores case.
  const needle = query.trim().toLowerCase();

  // The search box. Section shows it to the right of the title (its `aside` slot).
  const aside = (
    <label className="block w-full sm:w-64">
      <span className="sr-only">Filter skills</span>
      <input
        id="skill-filter"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter skills…"
        className="filter w-full"
      />
    </label>
  );

  return (
    <Section id="skills" eyebrow={`Skills · ${r.tab}`} title="Tools I work with" aside={aside}>
      {/*
        key={role}: a new role rebuilds the groups, which replays their rise-in animation, each
        group 70 ms after the one before.
      */}
      <div key={role} className="grid gap-x-10 gap-y-7 md:grid-cols-2">
        {r.skills.map(([group, list], gi) => (
          <div key={group} className="rise-in min-w-0" style={{ animationDelay: `${gi * 70}ms` }}>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-muted">{group}</p>
            <div className="flex flex-wrap gap-2">
              {list.split(SPLIT).map((t) => {
                // A tag matches when nothing is typed, or when its text contains what was typed.
                const hit = !needle || t.toLowerCase().includes(needle);
                return (
                  <span key={t} className={`tag ${hit ? '' : 'tag-dim'}`}>
                    {t}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
