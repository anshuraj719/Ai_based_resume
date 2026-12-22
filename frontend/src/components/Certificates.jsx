/*
 * Certificates.jsx - the certifications section.
 *
 *   * A row of buttons chooses which issuer to show (All, Microsoft, AWS ...).
 *   * The certificates that matter most for the picked role come first and are
 *     highlighted. Which ones those are is set by `key` in ROLES (data.js).
 *   * The ranking banner at the bottom is typed in this file.
 *
 * YOU'D EDIT THIS FILE WHEN
 *   * you add a certificate from a new issuer: add the issuer to VENDORS below, spelled the
 *     same way as the `vendor` in CERTS (data.js)
 *   * you add or remove a certificate: the title says "Ten certificates", so update it too
 */

import { useState } from 'react';
import { CERTS, ROLES } from '../data.js';
import { Section, Segment, SpotCard } from './ui.jsx';

// The issuers that get their own button, in button order. A certificate from an issuer that
// is not listed here still shows under "All", but has no button of its own.
const VENDORS = ['Microsoft', 'AWS', 'GitHub', 'Databricks', 'Claude'];

// CertCard: one certificate. `isKey` highlights it as important for the picked role and adds
// "key for <role>" to its label. `i` staggers the fade-up between the two columns.
function CertCard({ cert, isKey, tab, i }) {
  return (
    <SpotCard as="li" i={i} className={`cert list-none p-5 ${isKey ? 'ring-1 ring-accent' : ''}`}>
      <div className="flex items-start gap-4">
        <svg
          viewBox="0 0 24 24"
          width="30"
          height="30"
          aria-hidden="true"
          className={`cert-badge shrink-0 ${isKey ? 'text-accent' : 'text-muted'}`}
        >
          <path
            d="M12 2.5l2.4 2 3.1-.4.9 3 2.7 1.6-1.1 2.9 1.1 2.9-2.7 1.6-.9 3-3.1-.4-2.4 2-2.4-2-3.1.4-.9-3-2.7-1.6 1.1-2.9-1.1-2.9 2.7-1.6.9-3 3.1.4z"
            fill="currentColor"
            fillOpacity=".14"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M8.5 12.2l2.4 2.4 4.6-4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{cert.n}</p>
          <p className={`mt-2 font-mono text-xs ${isKey ? 'text-accent' : 'text-muted'}`}>
            {cert.vendor} · {cert.l}
            {isKey ? ` · key for ${tab}` : ''}
          </p>
        </div>
      </div>
    </SpotCard>
  );
}

// Certificates: `role` is the picked role (it comes from App.jsx).
export default function Certificates({ role }) {
  const [vendor, setVendor] = useState('all');
  const r = ROLES[role];

  // The buttons: "All" first, then one per issuer, each labelled with how many it covers.
  const items = [
    { id: 'all', label: `All ${CERTS.length}` },
    ...VENDORS.map((v) => ({ id: v, label: `${v} ${CERTS.filter((c) => c.vendor === v).length}` })),
  ];

  // The certificates the chosen issuer button leaves in play.
  const pool = vendor === 'all' ? CERTS : CERTS.filter((c) => c.vendor === vendor);

  // The role's key certificates first, in the order the role lists them. find() looks each id
  // up in the pool, and any id that is not there is dropped.
  const keyCerts = r.key.map((id) => pool.find((c) => c.id === id)).filter(Boolean);

  // Everything else, in the order of CERTS.
  const otherCerts = pool.filter((c) => !r.key.includes(c.id));

  return (
    <Section
      id="certs"
      eyebrow="Certifications"
      title="Ten certificates, led by the ones this role needs"
      aside={<Segment label="Filter certificates by issuer" items={items} value={vendor} onChange={setVendor} />}
    >

      {/*
        The key changes whenever the role or the issuer button changes, which rebuilds the list and
        replays the rise-in animation.
      */}
      <ul key={`${role}-${vendor}`} className="rise-in m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
        {keyCerts.map((c, k) => (
          <CertCard key={c.id} cert={c} isKey tab={r.tab} i={k % 2} />
        ))}
        {otherCerts.map((c, k) => (
          <CertCard key={c.id} cert={c} isKey={false} tab={r.tab} i={k % 2} />
        ))}
      </ul>

      {/* The ranking banner. The sweep of light across it is CSS (.rank-banner in index.css). */}
      <div className="rank-banner mt-7 rounded-2xl border border-line bg-soft p-5 md:flex md:items-center md:gap-5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">Ranking</p>
        <p className="mt-2 md:mt-0">
          <span className="font-semibold">One of the top 35 performers across TCS</span> in the Microsoft Azure
          certification programme (2026).
        </p>
      </div>
    </Section>
  );
}
