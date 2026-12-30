# portfolio-site

My portfolio: one static page about my projects, built with Astro. No UI or CSS framework.

## Run it

Needs Node 24 or later.

```sh
npm ci
npm run build:sample   # build with made-up status data (the page says "sample data")
npm run preview
```

A plain `npm run build` (or `npm run dev`) needs real status data first: `npm run status`.

## Test it

```sh
npx playwright install chromium webkit   # once
npm test             # status logic, the fetch script, the launch switch
npm run check        # astro check
npm run test:page    # builds the sample states and checks them in Chromium and WebKit
```

## The checks strip

`scripts/fetch-status.mjs` writes `status/current.json` from GitHub Actions: the newest completed run on `main` for each project, then this site's last deploy. GitHub calls a run that hit its time limit "cancelled", so a cancelled run that had started shows as "didn't finish"; one replaced while it waited is skipped, like any run that never ran. A live site check started by hand can be pointed at a preview, so it counts only when the run's name says production. The build reads that file (or `STATUS_FILE`).

| Variable | Used for |
| --- | --- |
| `STATUS_TOKEN` | Read access to Actions on the one private repo. Sent with that request only. |
| `GITHUB_TOKEN` | Optional, for the public repos. |
| `GITHUB_REPOSITORY` | Where to find the last `deploy.yml` run. Without it (a local run) the deploy line is left out. |

If anything is wrong (network, a non-200 answer, an unexpected shape, a bad date, no usable run), the script exits with an error, names the signal and writes nothing, so an existing file stays as it was. The page is static, so it also compares the visitor's clock with the collection time and says so when the data is more than 26 hours old.

## The answer test

The LightRAG card reads `src/data/lightrag-answer-test.json`, and the questions and replies are in `docs/lightrag-answer-test-2026-12-30.md`. The build fails when a run fact (date, versions, models, details or questions) is missing.

## The release drill

The replay on the brewq card reads `src/data/brewq-drill.json`: one recorded run of the bad release drill in `brewq-gitops`, in Sydney time. To show a newer run, change that file. The build fails when a time is missing or out of order, or when the request counts don't match the story the replay tells.

## Workflows

- `test.yml` runs the checks above on every pull request.
- `deploy.yml` runs on a push to `main`: the same tests, then collect the status data, build, and upload to Cloudflare. If a check can't be read, it stops and the old page stays up. Last, it checks that the live page and CV match the build.
- `refresh.yml` runs that deploy every four hours, so the checks strip stays current.

## Launching

`deploy.yml` sets `SITE_URL` to the public address, https://meeko.ariaspresso.com.au. The domain is attached to the Worker in Cloudflare rather than in `cloudflare.config.ts`, so the deploy key needs no access to DNS. Setting `SITE_URL` adds the canonical and link preview tags and allows indexing; without it every page is `noindex`. With it set, the build fails if `public/meeko-estores-cv.pdf` is missing or the status data is a sample.

The link preview image comes from `node scripts/make-link-preview.mjs`, run after a build.

## Font

Overpass, under the SIL Open Font License ([text](src/assets/fonts/OFL-overpass.txt)). This copy is subsetted, with its vertical metrics set to 96% ascent and 26% descent so capitals sit centred.
