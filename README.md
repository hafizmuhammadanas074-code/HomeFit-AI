# HomeFit AI

A free room image and furniture studio. The public site supports local photo analysis, optional live sample analysis, generation, editing, and furniture selection. Provider quotas still apply. Production demo profiles are disabled; private saved-project data is separate.

This repository contains the deployed application and assets, plus the database schema, tests, and recommendation-model training materials. No environment files, credentials, user records, or build output are included.

## Run the project locally

Use Node.js 24 and npm. From the extracted directory containing package.json run the following commands in PowerShell or a terminal.

```sh
npm ci
npm run dev
```

Open [localhost](http://127.0.0.1:3000) for the public studio. To enable the isolated legacy role fixtures for local testing only, set `HOMEFIT_LOCAL_CLASSIC_DEMO=1` before starting the local server. The switch is ignored on Vercel. No account or external API key is needed for those local fixtures. With no Supabase variables the development server uses Node's SQLite module and creates a local database under `.homefit`. A browser cookie selects a private demo workspace. Use the same browser when switching roles. A separate browser profile starts another workspace. Use fictional information and sample images in demos.

### Legacy local role-fixture walkthrough

1. Choose **Amina Khan**, open **Design studio** and compare the three plans for her 3.6 × 3 m bedroom. The initial Balanced estimate is PKR 61,816. Ask “Make it brighter and reduce the cost by 15%”. Inspect the cost change, retained dimensions, earlier versions and staged tasks.
2. Add the plan to the list or compare pieces in **Catalogue**. Save a favourite, reload, then open **Shopping list** and request a quote. Use a distinctive note to identify the new request.
3. Switch to **Hira Shah** in the same browser. Review workers, approve the pending applicant if desired, and assign the new request to **Bilal Ahmed** under **Quotes & bookings**.
4. Open **Sana Malik** to check the assignment is absent. As **Bilal Ahmed**, accept the assignment and submit a scope, materials, labour and duration. A separate preassigned sample job may also be visible.
5. As **Amina Khan**, accept the quote. As Bilal, schedule, start and complete the work. Inspect the history as Amina. The optional payment record and receipt are simulations. No funds are transferred.
6. Compare with **Zain Ali** and his 6.2 × 5 m family lounge. The furniture, finishes, renovation work and price respond to the different inputs. **Omar Raza** starts as a pending worker.

The seeded profiles appear only in the demo workspace. They have no passwords and do not grant privileges over real accounts. Each new demo workspace includes two households, three workers, one administrator, 37 illustrative catalogue items and eight service categories. Hosted demo workspaces share a separate table and are isolated by browser. The hosted server prunes inactive demo rows older than 14 days when a new workspace is created. The browser cookie lasts seven days.

## Project structure

| Path | Contents |
| --- | --- |
| `app/` | Next.js App Router, role gate, route handlers for sign-in, workspace operations and media, global styling |
| `components/` | Public gallery, dashboard, studio, shopping, booking, provider and admin interfaces |
| `lib/` | Zod contracts, planner, ML inference, optional Groq calls, account checks, database reads and updates, photo validation |
| `public/` | Local WebP concept imagery for rooms and illustrative products |
| `supabase/` | Initial PostgreSQL schema, recorded migration and catalogue seed |
| `tests/` | Unit, PostgreSQL/RLS and Playwright workflow tests |
| `ml/` | Synthetic examples, training, model coefficients, reference inference and metrics |
| `scripts/seed.ts` | Regenerates the catalogue seed SQL locally |

## Reproduce the database on a fresh Supabase project

**Do not rerun the baseline on the existing deployment.** It creates tables, policies and a bucket. It is intended for an empty Supabase project with the standard Auth and Storage schemas. Use the Supabase SQL Editor as project owner. Execute the files in this order.

1. `supabase/schema.sql` is the initial setup, originally executed directly. It creates 17 RLS-protected public tables, private helpers, the private homefit bucket and the RPC functions. It contains no populated application key.
2. Run `supabase/migrations/20261221165434_homefit_require_explicit_worker_approval.sql`. This is the original statement from the hosted migration history. Missing and non-approved worker status both produce a pending role. The history contained this one version at export time.
3. Run `supabase/seed.sql` to insert sample products and daily service rates. It leaves existing IDs unchanged. To regenerate this file from the TypeScript catalogue use `npm run seed`. This command writes the file only.
4. Generate a **new** random server key on your own machine and store it privately as HOMEFIT_SERVER_KEY in your local configuration or Vercel secret settings. For example, the following command prints a new value in your private terminal. Do not paste it into SQL or source control.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

5. With HOMEFIT_SERVER_KEY set in your private shell environment, compute its digest. Hash the exact text of the value, including every character, without a trailing newline.

```sh
node -e "console.log(require('node:crypto').createHash('sha256').update(process.env.HOMEFIT_SERVER_KEY).digest('hex'))"
```

6. Replace the placeholder below with the generated 64-character digest only. Run this once in the new project's SQL Editor. No key or production digest is supplied.

```sql
insert into hf_private.app_key (singleton, digest)
values (true, '<your new digest>');
```

7. Use email/password authentication in Supabase Auth. Set the Site URL and allowed redirects for your own deployment. Confirm the email when required, then sign in through the app to initialise a profile. Public registration permits customers and worker applicants. To bootstrap the first **real** administrator, use a fresh, verified account that you control, sign in once and copy its UUID from Auth. Verify the matching profile and update only that account from the SQL Editor.

```sql
update public.hf_profiles
set data = data || '{"role":"admin","approval":"Approved"}'::jsonb,
    updated_at = now()
where id = '<verified owner UUID>'::uuid
returning id, role;
```

8. Sign back in. Approve new workers in the admin portal. Use separate browser profiles for simultaneous live accounts. The demo switcher never changes the roles of actual Supabase users.

The authenticated Supabase client reads records under RLS. The server validates commands, ownership and status transitions, calculates costs and writes a delta through the transactional hf_commit function. The server-only header is an extra check for writes. No service-role credential is required. Real room photos are validated, resized and re-encoded as WebP for private Storage. Only an explicitly shared room photo follows an assignment. Demo images stay in the guest workspace. Never use the demo for personal documents.

## Configuration

No environment files are shipped. For a fresh local hosted configuration create your own ignored `.env.local` in the project root, or set the variables through your shell. For Vercel use the project's environment settings, set the intended environment and redeploy. Avoid mixing development and production keys.

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project URL from Supabase |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Corresponding publishable key |
| HOMEFIT_SERVER_KEY | Secret server value matching the new private digest |
| GROQ_API_KEY | Optional server-only key for text planning on real accounts |
| GROQ_MODEL | Optional JSON-capable Groq chat model. The code defaults to openai/gpt-oss-20b |
| VISION_PROVIDER | Optional: `groq` (default) or `gemini` for room photo analysis |
| VISION_API_KEY | Optional, server-only key for the selected vision provider |
| VISION_MODEL | Explicit image-capable model used together with the vision key |
| RULES_ONLY | Set to 1 to use deterministic catalogue scoring in place of the exported model |

Set all three database values together for a hosted project. Vercel requires the database configuration for a working workspace. The plain local demo requires none. The text provider is optional. Demo profiles always use the deterministic design planner. Real users with a configured Groq key get validated design guidance and product suggestions. Missing keys, malformed responses, unknown product IDs and provider failures lead to a labelled fallback. Photo analysis requires the vision key and model plus consent for the selected photo. Set `VISION_PROVIDER=gemini` for a Gemini model; leave unset for a Groq vision model. Gallery images are illustrative and separate from customer uploads.

## Tests and build

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser test starts a production server on 127.0.0.1 port 3244. Keep that port available. CHROMIUM_PATH can select an installed executable for controlled test environments. The PostgreSQL test uses an embedded PGlite instance with simulated Auth and Storage schemas. It exercises the original baseline. Apply the recorded migration as well when reproducing the hosted database. The tests use local fixtures, without sending real email or money. Use `npm start` after a build to serve the production app locally.

## Recommendation model

The training script creates 3,200 synthetic feature rows using a fixed seed, with probabilistic labels. A stratified split gives 2,400 training and 800 test examples. The logistic regression uses affordability, room suitability, style, colour, dimension fit, material, durability, lifestyle needs and saved status. The server scores with the exported weights and intercept. It separately rules out incompatible items in the recommendation list. A premium scenario can exceed budget and is marked accordingly.

| Held-out synthetic metric | Value |
| --- | ---: |
| Accuracy | 81.125% |
| Majority baseline | 59.625% |
| F1 | 0.7644 |
| ROC AUC | 0.8671 |
| Log loss | 0.4480 |

These describe the synthetic experiment. There is no real-customer accuracy estimate or automatic retraining. The deployed app needs no Python server. To reproduce training, use Python 3.11 or newer in an isolated environment. Training rewrites the dataset, evaluation and model files, so use a separate copy if you want to preserve the original hashes.

```sh
python -m pip install -r ml/requirements.txt
python ml/train.py
python ml/predict.py
```

## GitHub and Vercel

GitHub holds the application source and reviewed migrations. Vercel deploys the Next.js project from the repository after Git is connected; configure it for Node.js 24 with the repository root as the project root. Set database and optional AI variables in Vercel, not GitHub source. Do not reapply the baseline schema to the existing Supabase database. Keep the deployed domain in Supabase Auth's allowed redirect settings.

## Limitations and troubleshooting

- The rules planner responds to common changes in lighting, cost, storage, colour, style, wood finishes and exclusions. Other wording may leave the proposal unchanged. Untested live integrations include email confirmation, real Groq responses and vision.
- The planner applies footprint and area checks without a surveyed floor plan. Verify doors, clearances, quantities, services and all estimates on site. Illustrative prices and stock are not vendor commitments.
- The interface polls while visible and offers manual refresh. If an update conflicts, refresh before retrying. A new browser profile starts a fresh demo. Hosted errors often indicate a missing matching digest, a missing schema or an unconfigured environment.
- The demo only simulates payments and does not send photos to external providers. There is no payment gateway, WhatsApp or SMS. For wider use add distributed rate limits, pagination, stronger file lifecycle management and live-provider integration tests.

### Metered sample room tools
The homepage trial accepts no uploads or custom prompts. Gemini receives only the bundled
sample room photo and a generic room type. Trial requests atomically reserve allowances in
Supabase before a provider call; a provider attempt consumes its slot even if the provider fails.
The profile displays live daily allowances for customer accounts. A protected browser identifier,
a pseudonymous network limit, and a shared daily limit control guest use. Shared networks can
run out of guest tries; customers may sign in for their own allowance.

Cloudflare Workers AI text-to-image is optional and **disabled by default**. After verifying a
Workers Free account has access to FLUX.1 Schnell, set server-only `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_WORKERS_AI_TOKEN` (Workers AI run permission), then set
`HOMEFIT_FREE_IMAGE_TRIAL=1` and redeploy. Keep the Cloudflare account on Workers Free to avoid
overage charges, do not set these variables in a browser, and do not reuse the paid OpenAI
photo-edit configuration for the guest trial. The optional OpenAI photo-edit feature is separate.
