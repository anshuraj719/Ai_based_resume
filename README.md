# Anshu Raj - portfolio website with Leo, the AI chatbot

A React portfolio site, plus a small Python (FastAPI) backend that lets a chatbot named **Leo**
answer visitors' questions, politely and professionally, from your resume and your own words. It is
ready to deploy on Render in one go.

| Part | What it is | Folder |
| --- | --- | --- |
| Website | React 18, Vite and Tailwind CSS | `frontend/` |
| API | Python 3.11 or newer, FastAPI | `backend/` |
| Deploy recipe | a Render "Blueprint" | `render.yaml` |

Every source file starts with a comment that says what the file is for, and the code is
commented section by section. If you want to understand something, open the file and read from the top.

---

## How it fits together

```
 Visitor's browser
    |  1. loads the website            (static files from Render, always on)
    |  2. asks Leo a question          POST /api/chat
    v
 Your Python API  --- adds Leo's instructions and your story, sends it on --->  Your AI provider
 (on Render)      <----------------------- the answer ------------------------  (Gemini, Groq ...)
        ^
        the secret API key lives only here, in an environment variable
```

**Why a backend at all?** Your AI key is a secret. Everything inside a website's code can be read
by every visitor, so the key must stay on a server. The browser only ever talks to your API.

**How is Leo "trained"?** He is not trained in the machine-learning sense. On every question the
backend sends the AI two things: instructions (how Leo should sound, what he may say, never invent
anything) and everything Leo knows about you. That is why edits show up as soon as you redeploy, and
why there is no training cost. What Leo knows comes from two files:

- `backend/knowledge/profile.md` is **generated** from `frontend/src/data.js`, so the website and
  Leo always agree.
- `backend/knowledge/about-me.md` is **written by you**, in your own words: your story, your
  projects told properly, and example answers that Leo imitates. This file is what makes his
  answers sound polished, so it is worth an hour of your time (see "Making Leo's answers better").

---

## What is in the folder

```
render.yaml                     the Render Blueprint (creates both services)
README.md                       this file
frontend/                       the React website
  index.html                    the one page (title, description, fonts)
  package.json                  scripts and dependencies
  vite.config.js                dev server; forwards /api to the backend while you develop
  tailwind.config.js            colour names and fonts used by the Tailwind classes
  .env.example                  the one optional setting: VITE_API_URL
  scripts/export-profile.mjs    turns data.js into backend/knowledge/profile.md
  src/
    data.js                     ALL the site's content: edit your resume here
    App.jsx                     the page: sections, theme, keyboard shortcuts, command menu
    index.css                   colours, animations and custom classes
    components/
      Leo.jsx, Leo.css          the chatbot (calls your Python API)
      Hero, Journey, Work, Nexora, Skills, Certificates, Recognition, Education, Contact ...
                                one file per section
      ui.jsx                    small shared pieces (scramble text, cards, buttons)
    lib/                        tiny helpers (clipboard, confetti, reduced-motion checks)
backend/                        the Python API
  requirements.txt              the packages it needs (pinned versions)
  requirements-dev.txt          the same, plus pytest
  .env.example                  template for your private settings file, backend/.env
  app/
    main.py                     the web routes: /api/chat and /health
    config.py                   every setting, and the list of AI providers
    llm.py                      the one place that talks to the AI provider
    knowledge.py                reads the knowledge files and writes Leo's rules
    limits.py                   per-visitor and daily limits
    schemas.py                  what a valid chat request looks like
    check.py                    a 10-second self-test:  python -m app.check
    ask.py                      ask Leo questions from the terminal:  python -m app.ask
  knowledge/                    what Leo knows (profile.md, about-me.md)
  tests/                        109 automatic tests; none of them calls a real AI provider
```

---

## Run it on your computer

You need **Python 3.11 or newer**, **Node.js 18 or newer** (22 is what Render uses here), and the
API key from your AI provider. Use two terminals.

### Terminal 1: the Python API

macOS or Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Windows:

```bat
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

If PowerShell refuses to run the activate script, run
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` first, or use Command Prompt.

Open `backend/.env` in an editor and fill in `LLM_PROVIDER` and `LLM_API_KEY` (see the next
section). Then:

```bash
python -m app.check            # asks your provider one question and tells you what to fix
python -m app.ask --examples   # asks Leo typical recruiter questions and prints his answers
uvicorn app.main:app --reload  # starts the API at http://127.0.0.1:8000
```

### Terminal 2: the website

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173> and click the round Leo button in the corner. You do not need any
setting for the website: Vite forwards `/api` to the API on port 8000 by itself.

`npm install` may print "2 vulnerabilities" from `npm audit`. They are in Vite, the build tool, and
concern its **development server** (`npm run dev`) only. They are not part of the website that
visitors get, and the website's own dependencies have none. Keep the dev server on your own
computer (the default) and do not run it with `--host`. Moving to a newer major version of Vite
clears the warning, but it also changes the build tooling, so do that on purpose and re-test.

### Choosing your AI provider

Leo talks to any provider that offers an **OpenAI-style chat API**, which is nearly all of them.
Set `LLM_PROVIDER` to the company that issued your key:

| `LLM_PROVIDER` | Default model | Notes |
| --- | --- | --- |
| `gemini` | `gemini-flash-latest` | Google AI Studio key |
| `groq` | `openai/gpt-oss-120b` | |
| `mistral` | `mistral-small-latest` | |
| `deepseek` | `deepseek-flash` | |
| `openrouter` | none, set `LLM_MODEL` | one key, hundreds of models |
| `custom` | none, set `LLM_MODEL` | any other provider, see below |

**Your provider is not on the list?** Use `custom` and add two more lines to `backend/.env`:

```
LLM_PROVIDER=custom
LLM_API_KEY=your-secret-key
LLM_BASE_URL=https://api.your-provider.com/v1
LLM_MODEL=the-model-name
```

Find `LLM_BASE_URL` in the provider's docs, under "OpenAI compatible" or similar. It usually ends
in `/v1` and does **not** include `/chat/completions` (Leo adds that). Copy the model name exactly
as the docs spell it. Model names get renamed and retired often. If Leo suddenly stops answering
and the logs say `HTTP 404`, set `LLM_MODEL` to a current name.

If `python -m app.check` fails and you cannot see why, the message it prints says what to fix.

---

## Deploy on Render

1. **Put the project on GitHub.** A private repository is fine. `.env` is listed in `.gitignore`,
   so your key is never uploaded. Run `git status` before you commit and make sure no `.env` file
   is listed.
2. In the Render dashboard choose **New > Blueprint** and pick the repository. Render reads
   `render.yaml` and lists two services:
   - `anshu-raj-leo-api`, the Python API (a web service on the free plan, in Singapore)
   - `anshu-raj-portfolio`, the React website (a static site)
3. Render asks for two values, **`LLM_PROVIDER`** and **`LLM_API_KEY`**. Type them there. They are
   stored by Render and never written into any file. Using `custom`? After the first deploy, open
   the API service's **Environment** tab, add `LLM_BASE_URL` and `LLM_MODEL`, and choose
   **Save and deploy**.
4. Click **Apply** and wait a few minutes for both builds.
5. Open `https://anshu-raj-leo-api.onrender.com/health`. You should see `"chat_ready": true`. If it
   says `false`, the `"problem"` line tells you what is missing. Then open the website and ask Leo
   something.

The site's address is `https://anshu-raj-portfolio.onrender.com`.

### If your addresses are different

Render builds each address from the service name. If a name is already taken, Render adds a random
ending, and the real address is shown at the top of each service's page. Then fix two settings
(the file `render.yaml` only holds the defaults):

- On the **website** service, set `VITE_API_URL` to the API's real address, and choose
  **Save, rebuild, and deploy**. The address is baked into the built files, so the website must be
  rebuilt.
- On the **API** service, set `ALLOWED_ORIGINS` to the website's real address and choose
  **Save and deploy**. It must match exactly: start with `https://`, no slash at the end. If you
  connect your own domain, list both addresses, separated by a comma.

### The free plan falls asleep

On Render's free plan the API goes to sleep after 15 minutes without visitors, and waking it takes
about a minute. The website softens this in two ways: it wakes the API in the background as soon as
the page opens, and if an answer takes longer than 10 seconds it shows "Leo is waking up after a
quiet spell". The website itself never sleeps, because it is a static site.

Other facts about the free plan: the workspace gets 750 free instance hours a month (one service
running all month uses about 744), and Render may restart a free service at any time. The limits
described below live in memory, so a restart resets them.

To remove the wait, change `plan: free` to `plan: starter` for the API in `render.yaml`. That is a
paid plan.

---

## Settings (environment variables)

Set these in `backend/.env` on your computer, or on the API service's **Environment** tab on
Render. Every one is explained in `backend/.env.example`.

| Name | Required | Default | What it does |
| --- | --- | --- | --- |
| `LLM_PROVIDER` | yes | none | which company issued your key (table above) |
| `LLM_API_KEY` | yes | none | your secret key (`GEMINI_API_KEY`, `GROQ_API_KEY` ... also work) |
| `LLM_BASE_URL` | for `custom` | the preset's | provider address, without `/chat/completions` |
| `LLM_MODEL` | for `custom`, `openrouter` | the preset's | model name |
| `LLM_EXTRA_BODY` | no | the preset's | extra JSON fields sent to the provider; `{}` sends none |
| `ALLOWED_ORIGINS` | on Render | local dev addresses | website addresses allowed to call the API |
| `RATE_LIMIT` | no | 20 | questions one visitor may ask ... |
| `RATE_WINDOW_SECONDS` | no | 600 | ... within this many seconds |
| `DAILY_LIMIT` | no | 500 | questions all visitors together may ask per day |
| `LLM_MAX_TOKENS` | no | 2048 | the ceiling for one answer, counted in tokens (a good answer uses about 200) |
| `LLM_TEMPERATURE` | no | the provider's | how freely the AI words things, 0 to 2. Try `0.4`: accurate and still natural |
| `LLM_TIMEOUT_SECONDS` | no | 25 | how long to wait for the provider |
| `OWNER_NAME` | no | Anshu Raj | whose portfolio this is |
| `DEBUG` | no | off | `1` shows an interactive test page at `/docs` |

The website has one optional setting, `VITE_API_URL` (see `frontend/.env.example`). Leave it empty
while developing.

**Never put the API key anywhere except `backend/.env` or Render's Environment tab.** Not in the
website's code, not in a `VITE_` variable (those are sent to every visitor), not in a chat, an
issue or a screenshot.

---

## Making Leo's answers better

Leo's answers depend on three things: **what he knows**, **how he is told to speak**, and **which
AI model you chose**. You control all three.

### 1. Tell Leo about yourself (the biggest improvement)

Open `backend/knowledge/about-me.md`. A long comment at the top explains how to fill it in. In short:

- **Check every line that is already there.** It was pre-filled from the facts used to build the
  website. Anything that is not exactly true, fix or delete.
- **Fill the empty sections** (`How he works`, `What he is looking for`, `Things Leo should not
  discuss`). An empty section is ignored, so leaving one blank does no harm.
- **Edit the example answers** at the bottom. Leo copies their tone, length and structure, so this is
  the strongest lever you have. If Leo ever answers a question badly, write the answer you wish he
  had given, add it as another `### Question: ...` block, and ask him again.
- Anything inside `<!-- ... -->` is private. Leo never sees it.
- Write about Anshu in the third person ("Anshu built ..."), because Leo speaks about him.

### 2. Try your changes in the terminal

You do not need the website for this. From the `backend` folder, with your virtual environment
active:

```bash
python -m app.ask "Why should we hire Anshu?"   # one question
python -m app.ask --examples                    # a set of typical recruiter questions
python -m app.ask --show-prompt                 # exactly what Leo is told, and its size
```

Each question is a real call to your provider, so it uses a little of your quota. Edit
`about-me.md`, run it again, and read the answers like a recruiter would.

### 3. After you change the website's content

```bash
cd frontend
npm run export:profile       # rewrites backend/knowledge/profile.md
```

Then commit and push. Render redeploys the API by itself. To only check whether `profile.md` is out
of date, run `npm run export:profile -- --check`.

### 4. Change how Leo speaks

The instructions are plain English in `build_system_prompt()` in `backend/app/knowledge.py`, in four
parts: how he sounds, how he answers (length and structure), how he persuades without ever
inventing, and what he stays away from. Change a sentence, run `python -m app.ask --examples`, and
compare. The tests in `backend/tests/test_knowledge.py` fail if you remove or reword a rule that protects
you, such as "never invent a fact", so a careless edit cannot switch it off unnoticed.

### 5. Choose a stronger model if answers still feel thin

A small or free model follows instructions less well. The same files give noticeably better answers
from a larger model, so if you have a choice, set `LLM_MODEL` to your provider's bigger model and
compare with `python -m app.ask --examples`. Setting `LLM_TEMPERATURE=0.4` often helps too.

Everything in the `knowledge/` folder is sent to your AI provider with each question, together with
the instructions: roughly 6,000 tokens at the moment (`--show-prompt` prints the exact size). Write
only what you are happy for any visitor to read, and never put secrets there.

---

## Cost and safety

- **Set a spending limit in your provider's dashboard.** That is the real safety net.
- The API also protects you by itself: one visitor can ask 20 questions per 10 minutes, and all
  visitors together can ask 500 per day. After that Leo politely says he is busy. These limits are
  a best-effort guard, not a security wall, so keep the provider limit as well.
- Only the websites listed in `ALLOWED_ORIGINS` may call the API from a browser.
- Questions are not logged and not stored. The server keeps only in-memory counters.
- Visitors never see technical details. If the provider fails, they get a short friendly message,
  and the advice for you goes to the API's logs (Render dashboard > API service > Logs).

---

## Troubleshooting

| What you see | Likely cause | What to do |
| --- | --- | --- |
| Leo says "I'm not connected yet" | `LLM_PROVIDER` or `LLM_API_KEY` is missing | open `/health` on your API and read the `problem` line |
| Leo says "I can't answer right now" and the log shows `HTTP 401` or `403` | the key was rejected, or `LLM_PROVIDER` is not the company that issued it | check the key and the provider name |
| The log shows `HTTP 404` | the model was renamed or retired, or the base URL is wrong | set `LLM_MODEL` to a current name; check `LLM_BASE_URL` |
| The log shows `HTTP 400` about an unknown field | the provider does not accept the preset's extra field | set `LLM_EXTRA_BODY={}` |
| The log shows `HTTP 429` | your provider's rate limit or free quota is used up | wait, or check your plan |
| Leo works on your computer but not on Render, and the browser console says "blocked by CORS policy" | `ALLOWED_ORIGINS` does not match the website's address exactly | fix it (no slash at the end, `https://`), then Save and deploy the API |
| Leo works locally, but on Render the website cannot find the API | `VITE_API_URL` is wrong, or the website was not rebuilt after you changed it | fix it, then Save, rebuild, and deploy the website |
| The first answer takes up to a minute | the free plan was asleep | normal, see "The free plan falls asleep" |
| Answers feel flat, generic or too short | the model is small, or `about-me.md` is thin | fill in `about-me.md` and its example answers; try a stronger `LLM_MODEL`; compare with `python -m app.ask --examples` |
| An answer stops in the middle of a sentence | the model used up its answer budget (some models spend part of it on hidden thinking) | raise `LLM_MAX_TOKENS`. Leo already cuts such an answer back to its last complete sentence |
| Leo states something that is not true | the model guessed | write the true fact into `about-me.md`, run `python -m app.ask` with the same question, and check that the answer is now right |
| `python -m app.check` says `LLM_PROVIDER` is not set | there is no `backend/.env`, or it is in the wrong folder | it belongs next to `.env.example`, inside `backend/` |
| `ModuleNotFoundError` | the virtual environment is not active | activate it (`source .venv/bin/activate`, or `.venv\Scripts\activate`) |

---

## The website

**Editing your content.** Almost everything you read on the page comes from `frontend/src/data.js`.
Change a sentence, a date or a number there and the page updates. The comments at the top of the
file list every section.

**Keyboard shortcuts.**

| Keys | What happens |
| --- | --- |
| Ctrl+K (Cmd+K on a Mac), or `/` | opens the command menu |
| 1 to 5 | switches the role the page is tailored to |
| Esc | closes the command menu, or Leo's window |

**Leo's window.** Answers can contain **bold** key phrases, short lists, and clickable links to
your email, LinkedIn and GitHub (exactly those three, taken from `data.js`; any other address in an
answer stays plain text). The greeting and the four suggested questions are at the top of
`frontend/src/components/Leo.jsx`.

The page follows the system's light or dark setting until the visitor picks one. It respects the
"reduce motion" setting, and it works with a keyboard and a screen reader.

**Privacy: your email and phone number are public.** They are shown in the Contact section, can be
copied from the command menu, and are part of Leo's profile. If you deploy publicly and do not want
that:

1. In `frontend/src/components/Contact.jsx`, delete the Email and Phone rows from `ROWS`.
2. In `frontend/src/App.jsx`, delete the "Copy email" and "Copy phone number" actions.
3. In `frontend/src/data.js`, empty the `email` and `phone` values.
4. Run `npm run export:profile` so Leo forgets them too. Empty values are left out, and Leo's error
   messages stop mentioning the email.

Visitors' questions go to the AI provider you chose. Read that provider's privacy terms if that
matters to you.

---

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
```

The 109 tests check the limits, the settings, the knowledge loader and Leo's instructions, the
provider calls, the terminal tool and the whole API. They use a stand-in for the AI provider, so they never need a key and never cost money.
