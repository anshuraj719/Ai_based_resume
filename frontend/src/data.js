/*
 * data.js - all of the site's content lives in this one file.
 *
 * Change a sentence, a date or a number here and the page updates. Leo, the chatbot, learns the
 * change too once you run the export command described below. For a content edit you rarely
 * need to open any other file.
 *
 * WHAT IS IN HERE
 *   ME        your name, location and contact details
 *   ORDER     the order of the five role buttons (it also sets the keys 1 to 5)
 *   ROLES     one entry per role: headline, summary, skills, and which certificates come first
 *   CERTS     every certificate
 *   WORK      the three project cards in the Work section
 *   AGENTS    the three Nexora agents (the hero preview and the Nexora section both show them)
 *   LOG       the lines printed by the Nexora "Run the pipeline" replay
 *   CCL       the three internship projects
 *   JOURNEY   the timeline
 *   EDU       education
 *   STATS     the four number tiles under the scrolling tool names
 *   ROLL      the rotating words in "I build ..."
 *
 * HOW LEO LEARNS FROM THIS FILE
 *   Leo does not read this file in the browser. He reads a text file on the backend,
 *   backend/knowledge/profile.md, which is generated from this one. After you edit anything
 *   here, run this inside the frontend folder:
 *
 *       npm run export:profile
 *
 *   then commit and push, so Render redeploys the API with the new profile. To only check
 *   whether profile.md is out of date, run "npm run export:profile -- --check".
 *   Facts that do not belong on the page go in backend/knowledge/about-me.md instead.
 *
 * HEADS UP: PRIVACY
 *   The email address and phone number below appear on the public page, can be copied from the
 *   command menu, and are part of Leo's profile. To keep them private: delete the Email and
 *   Phone rows in components/Contact.jsx, delete the two "Copy" actions for them in App.jsx,
 *   set both values below to '' and run the export command again (empty values are left out).
 */

// You, in one place.
//   loc           shown in the hero line and in the footer
//   linkedin      the short text shown on the page, without https://
//   linkedinUrl   the real link, used by the link and the Copy action (same for github)
export const ME = {
  name: 'Anshu Raj',
  loc: 'Ramgarh, Jharkhand',
  email: 'anshurajdubey719@gmail.com',
  phone: '+91 7209482612',
  linkedin: 'linkedin.com/in/anshu-raj1',
  linkedinUrl: 'https://www.linkedin.com/in/anshu-raj1',
  github: 'github.com/anshuraj719',
  githubUrl: 'https://github.com/anshuraj719',
};

// The order of the role buttons. The position also sets the keyboard key: the first role
// is key 1, the second is key 2, and so on. Every name here must be a key of ROLES below.
// NOTE: the hero says "press 1 to 5". If you change how many roles there are, update that
// hint in components/Hero.jsx too.
export const ORDER = ['agentic', 'ai', 'ml', 'be', 'sde'];

// One entry per role. The hero, the skills list and the certificate order all follow the
// role the visitor picks.
//   tab       the label on the role button
//   head      the big headline for the role
//   sub       the line under the headline
//   summary   the paragraph under that
//   skills    a list of [group name, "skill, skill, skill"]. The skills are one
//             comma-separated string; a comma inside brackets, as in "AWS (S3, EC2)",
//             does not split the tag.
//   key       certificate ids (see CERTS) that come first for this role, in this order
export const ROLES = {
  agentic: {
    tab: 'Agentic AI',
    head: 'Agentic AI Engineer',
    sub: 'AI agents, tool use, agentic workflows',
    summary:
      'I build multi-agent AI systems and data tooling on Databricks, ThoughtSpot and Atlan. My agents cut platform licence cost by 10 to 20%, and Nexora, my three-agent tool, modernises legacy code.',
    skills: [
      ['Languages', 'Python, SQL, Java, JavaScript'],
      ['Agentic AI', 'Multi-Agent Workflows, Function Calling and Tool Use, LangChain, Prompt Engineering, RAG, Vector Embeddings'],
      ['LLM platforms', 'Claude API, Azure AI Services'],
      ['Backend', 'FastAPI, REST APIs, Streamlit'],
      ['Data and databases', 'Pandas, PySpark, MongoDB, MySQL, Chroma, Pinecone'],
      ['Platforms and cloud', 'Databricks, ThoughtSpot, Atlan, AWS, Azure, Docker, Git, GitHub Actions'],
    ],

    // Ids from CERTS: these come first, and are highlighted, when this role is picked.
    key: ['agentic', 'azai', 'claude', 'aiprac'],
  },
  ai: {
    tab: 'AI Engineer',
    head: 'AI Engineer',
    sub: 'LLMs, RAG and agentic workflows',
    summary:
      'I build AI agents and data tooling on Databricks, ThoughtSpot and Atlan, and I built Nexora, a three-agent AI tool that modernises legacy code.',
    skills: [
      ['Languages', 'Python, Java, SQL, JavaScript'],
      ['AI and LLM', 'LangChain, RAG, Agentic Workflows, Function Calling, Prompt Engineering, Vector Embeddings, Claude API, Azure AI Services, MLOps'],
      ['Data', 'Pandas, NumPy, Scikit-Learn, PySpark'],
      ['Backend', 'FastAPI, REST APIs, Streamlit'],
      ['Databases', 'MongoDB, MySQL, Chroma, Pinecone'],
      ['Platforms and cloud', 'Databricks, ThoughtSpot, Atlan, AWS, Azure, Docker, Git, GitHub Actions'],
    ],
    key: ['azai', 'mlops', 'aiprac', 'agentic'],
  },
  ml: {
    tab: 'ML Engineer',
    head: 'Machine Learning Engineer',
    sub: 'Python, PySpark, Databricks, MLOps',
    summary:
      'I work on data and AI tooling with Databricks, ThoughtSpot and Atlan. I built agents that find inactive users from usage data, and Nexora, an AI tool that modernises legacy code.',
    skills: [
      ['Languages', 'Python, SQL, Java'],
      ['Machine learning', 'Supervised and Unsupervised Learning, Feature Engineering, Model Evaluation Metrics, MLOps, Pandas, NumPy, Scikit-Learn'],
      ['Data engineering', 'PySpark, Databricks, Delta Lake, ETL Pipelines, Data Preprocessing'],
      ['AI', 'Embeddings, LangChain, Azure AI Services'],
      ['Databases', 'MySQL, Oracle Database, MongoDB'],
      ['Platforms and cloud', 'ThoughtSpot, Atlan, AWS, Azure, Docker, Git, GitHub Actions'],
    ],
    key: ['mlops', 'dbx', 'aiprac', 'azai'],
  },
  be: {
    tab: 'Python Backend',
    head: 'Python Backend Developer',
    sub: 'FastAPI, REST APIs, cloud',
    summary:
      'I build internal web apps, automation and data tooling in Python, FastAPI, SQL and Docker, including an access request app on Databricks metadata and an admin app that migrates ThoughtSpot content.',
    skills: [
      ['Languages', 'Python, SQL, Java, JavaScript'],
      ['Backend', 'FastAPI, REST APIs, API Security, AsyncIO, Streamlit'],
      ['Databases', 'MySQL, Oracle Database, MongoDB, Query Optimisation, Indexing'],
      ['Cloud and infrastructure', 'AWS (S3, EC2, IAM), Azure, Docker, Linux'],
      ['DevOps and tools', 'Git, GitHub Actions, Postman, VS Code'],
      ['Platforms', 'Databricks, ThoughtSpot, Atlan'],
    ],
    key: ['azai', 'mlops', 'cloudprac'],
  },
  sde: {
    tab: 'SDE',
    head: 'Software Development Engineer',
    sub: 'Java, Python, full-stack',
    summary:
      'I build internal tools and web apps end to end in Java, Python and JavaScript, with a DSA and OOP foundation. I have solved 155+ DSA problems and built Nexora, an AI tool that modernises legacy code.',
    skills: [
      ['Languages', 'Java, Python, JavaScript, SQL'],
      ['Core CS', 'Data Structures and Algorithms, OOP, DBMS, System Design Fundamentals'],
      ['Web and APIs', 'ReactJS, Express.js, FastAPI, REST APIs, HTML5, CSS3, Tailwind CSS'],
      ['Databases', 'MySQL, Oracle Database, MongoDB'],
      ['DevOps and cloud', 'Git, Docker, GitHub Actions, CI/CD, AWS, Azure'],
      ['Tools', 'VS Code, Eclipse, Postman, Linux'],
    ],
    key: ['azai', 'mlops', 'cloudprac'],
  },
};

// Every certificate.
//   id       a short nickname that ROLES[...].key uses to say which ones lead for a role
//   vendor   who issued it. To give an issuer its own button, add the name to VENDORS in
//            components/Certificates.jsx
//   n        the full name shown on the card
//   l        the level, shown in small type under the name
export const CERTS = [
  { id: 'mlops', vendor: 'Microsoft', n: 'Microsoft Certified: Machine Learning Operations Engineer Associate', l: 'Associate' },
  { id: 'azai', vendor: 'Microsoft', n: 'Microsoft Certified: Azure AI Apps and Agents Developer Associate', l: 'Associate' },
  { id: 'dbx', vendor: 'Databricks', n: 'Databricks Certified Data Engineer Associate', l: 'Associate' },
  { id: 'agentic', vendor: 'GitHub', n: 'GitHub Certified: Agentic AI Developer', l: 'Developer' },
  { id: 'aiprac', vendor: 'AWS', n: 'AWS Certified AI Practitioner', l: 'Practitioner' },
  { id: 'claude', vendor: 'Claude', n: 'Claude Certified Developer - Foundations', l: 'Foundations' },
  { id: 'cloudprac', vendor: 'AWS', n: 'AWS Certified Cloud Practitioner', l: 'Practitioner' },
  { id: 'azfund', vendor: 'Microsoft', n: 'Microsoft Certified: Azure Fundamentals', l: 'Fundamentals' },
  { id: 'copilot', vendor: 'GitHub', n: 'GitHub Copilot', l: 'Certificate' },
  { id: 'actions', vendor: 'GitHub', n: 'GitHub Actions', l: 'Certificate' },
];

// The three project cards at the top of the Work section.
//   t   the title
//   d   what it is
//   r   the short result line, shown in green under the description
// The longer "Environment migration admin app" card below them is written in
// components/Work.jsx.
export const WORK = [
  {
    t: 'Licence-saving AI agents',
    d: 'Agents on ThoughtSpot find users inactive for 90+ days, so unused licences can be reclaimed.',
    r: 'Cut licence cost by 10 to 20%',
  },
  {
    t: 'Data access request and audit app',
    d: 'A web app on Databricks ownership metadata (owner and creator). Users request catalogue or database access, and data owners and admins approve or deny in one workflow.',
    r: 'One place for every request',
  },
  {
    t: 'Atlan metadata work',
    d: 'Part of the Atlan team on the project, working on metadata management and bulk upload.',
    r: 'Metadata management and bulk upload',
  },
];

// The three Nexora agents, in the order they run.
//   id      also the icon name in the Nexora diagram (components/Nexora.jsx), so keep it as
//           planner, executor or tester unless you add an icon there
//   n       the display name
//   short   the one-line label under the name in both diagrams
//   d       the longer text shown in the "Agent" card
export const AGENTS = [
  { id: 'planner', n: 'Planner', short: 'plans how to proceed', d: 'Plans how to proceed. It breaks the modernisation job into steps before any code changes.' },
  { id: 'executor', n: 'Executor', short: 'applies the code changes', d: 'Executes the code-changing part. It applies the planned changes to the legacy code.' },
  { id: 'tester', n: 'Tester', short: 'tests code, functions and components', d: 'Tests all of the code, functions and components after the changes.' },
];

// The lines printed by the Nexora "Run the pipeline" replay, one after another.
//   t   the text of the line
//   a   the stop of the diagram that is working while this line is shown:
//       0 = Planner, 1 = Executor, 2 = Tester, 3 = the finished modern code
// TRY IT: add another line with a: 1 right after the executor line, then press "Run the
// pipeline". The counter above the terminal becomes x/7 and the new line appears in turn.
export const LOG = [
  { a: 0, t: 'planner: reading the legacy code and breaking the job into steps' },
  { a: 0, t: 'planner: plan ready, handing over to the executor' },
  { a: 1, t: 'executor: applying the planned code changes' },
  { a: 2, t: 'tester: testing the code, functions and components' },
  { a: 2, t: 'tester: checks complete' },
  { a: 3, t: 'nexora: modernised code ready' },
];

// The three internship projects from CCL, shown as cards under the Nexora section.
//   n   the project name
//   d   what it does
export const CCL = [
  { n: 'Internship Management System', d: 'Full-stack app that streamlines internship applications and approvals, with admin dashboards for metrics, approval rates and pending actions.' },
  { n: 'Quarters Management System', d: 'Full-stack app for quarter requests, approvals and occupancy tracking that reduced manual workload.' },
  { n: 'Ticket Booking System', d: 'Responsive booking platform that replaced manual registration for internal CCL events.' },
];

// The timeline, oldest first. The line in the Journey section fills in this order.
//   when   the date or period, in small type
//   what   the headline of the stop
//   note   a sentence or two under it
// On wide screens the first stop sits left of the line, the next one right, and so on.
export const JOURNEY = [
  { when: '2022 – 2025', what: 'BCA, Ramgarh College', note: 'Computer Applications. CGPA 7.8.' },
  { when: '14 Jun – 30 Jul 2025', what: 'System Intern, Central Coalfields Limited', note: 'Supported SAP, Oracle Database and WebLogic Server; optimised database queries and documented procedures.' },
  { when: '22 Jan 2026', what: 'Joined TCS as an Ignite Trainee', note: 'Started the trainee programme and took on the Single Point of Contact role for Nexora.' },
  { when: 'Jan – May 2026', what: 'Built Nexora', note: 'An AI tool that modernises legacy code, with three agents: Planner, Executor and Tester. Cut manual modernisation effort by 90 to 95%.' },
  { when: 'Jun 2026', what: 'Developer, Data and AI Platform Project', note: 'Building AI agents, a data access request app and an admin app on ThoughtSpot, Databricks and Atlan.' },
  { when: '5 Aug 2026', what: 'On the Spot (Team) Award', note: 'First recognition, given by TCS project leadership.' },
  { when: '16 Nov 2026', what: 'On the Spot (Team) Award', note: 'Second recognition, given by TCS project leadership.' },
];

// Education, newest first. Each entry becomes one card (components/Education.jsx).
//   degree, college, years, score
export const EDU = [
  { degree: 'Bachelor of Computer Application (BCA)', college: 'Ramgarh College, Ramgarh', years: '2022 – 2025', score: 'CGPA 7.8' },
  { degree: 'Higher Secondary (12th): Physics, Chemistry, Mathematics', college: 'J M College, Bhurkunda', years: '2020 – 2022', score: '82%' },
];

// The four number tiles under the scrolling tool names. Give each tile either `to` or
// `text` (if it has both, `to` wins).
//   to      a number that counts up from 0 when the tile scrolls into view
//   text    text shown exactly as written, for values that cannot be counted up ("10-20%")
//   label   the sentence under the number
// TRY IT: change `to: 2` to another number and reload. The tile counts up to it.
// NOTE: the "2" matches the two awards in components/Recognition.jsx and in JOURNEY above,
// so change them together.
export const STATS = [
  { to: 2, label: 'On the Spot Team Awards from TCS project leadership' },
  { to: 10, label: 'certifications, 3 at Associate level' },
  { text: '10–20%', label: 'platform licence cost cut by AI agents' },
  { text: '90–95%', label: 'manual modernisation effort cut by Nexora' },
];

// The words that rotate in the hero line "I build ...", one new word every 2.4 seconds.
// TRY IT: add a word to the end of the list and watch it join the rotation.
export const ROLL = ['AI agents', 'data platforms', 'backend services', 'legacy modernisation'];
