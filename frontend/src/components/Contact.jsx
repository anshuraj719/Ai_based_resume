/*
 * Contact.jsx - the contact section: ways to reach you, and the roles you are looking for.
 *
 * PRIVACY: everything shown here is public once the site is deployed. To keep your email
 * or phone number off the page, delete its row from ROWS (and see the note at the top of
 * data.js, which lists the other places they appear).
 */

import { ME, ORDER, ROLES } from '../data.js';
import { Copy, Section } from './ui.jsx';

// One row per way to reach you.
//   label   the small heading on the left
//   text    what is shown (for the links, the short form without https://)
//   copy    what the Copy button puts on the clipboard (leave it out for no button)
//   href    makes the text a link (leave it out for plain text)
// LinkedIn and GitHub show the short text but copy the full address.
const ROWS = [
  { label: 'Email', text: ME.email, copy: ME.email },
  { label: 'Phone', text: ME.phone, copy: ME.phone },
  { label: 'LinkedIn', text: ME.linkedin, copy: ME.linkedinUrl, href: ME.linkedinUrl },
  { label: 'GitHub', text: ME.github, copy: ME.githubUrl, href: ME.githubUrl },
  { label: 'Location', text: ME.loc },
];

// Contact: `onSay` shows a toast message (it comes from App.jsx and is used by Copy).
export default function Contact({ onSay }) {
  return (
    <Section id="contact" eyebrow="Contact" title="Let's talk about your next team">
      <div className="reveal divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {ROWS.map((r) => (
          <div key={r.label} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-5 transition-colors duration-300 hover:bg-soft">
            <span className="w-24 shrink-0 font-mono text-xs uppercase tracking-[0.14em] text-muted">{r.label}</span>
            {/*
              select-all: one click selects the whole value, so it is easy to copy by hand.
              The links open in a new tab, and rel="noopener noreferrer" stops that new page
              from reaching back into this one.
            */}
            <span className="min-w-0 flex-1 select-all break-words">
              {r.href ? (
                <a href={r.href} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
                  {r.text}
                </a>
              ) : (
                r.text
              )}
            </span>
            {r.copy && <Copy text={r.copy} label={r.label} onSay={onSay} />}
          </div>
        ))}
      </div>

      {/* The roles you are looking for: the same five as the role buttons. */}
      <div className="reveal mt-8">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted">Roles I am looking for</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ORDER.map((k) => (
            <span key={k} className="chip">
              <i />
              {ROLES[k].head}
            </span>
          ))}
        </div>
      </div>
    </Section>
  );
}
