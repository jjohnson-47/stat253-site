# STAT A253 learning resources

RW1 and RW2 share the [STAT A253 site](https://jjohnson-47.github.io/stat253-site/). The initial release preserves all 80 public files served by the [Fall site](https://jjohnson-47.github.io/stat253-fall2026-site/), including the original Fall wording. Its public build manifest identified revision `8e727eafdf62ffaed39cc6a514d4049a1e09d175`. The original checksums are in `releases/fall-baseline.json`.

## Work on the site

Use Node 24 and Python 3.10 or newer. The tests use their standard libraries.

- Edit public files in `public/`. The shared activity registry in `course.json` holds routes and embed dimensions.
- Run `npm run check` for the interactive tests, local links, all registered routes and the static build. To check an exact reproduction of the initial release, also run `python3 scripts/build.py --compare-fall`.
- Run `npm run preview` and open [the local preview](http://127.0.0.1:4321/stat253-site/).
- Obtain instructor approval for new or changed student-facing material before publishing. A push to `main` runs the checks and deploys the validated `_site/` artifact through Pages. Its `build-manifest.json` records the deployed revision and SHA-256 hashes.
- To restore an earlier release, revert the content change on `main`, run the checks and publish the resulting commit.

The initial migration carried the artifact validator, the URL-prefix preview server, the mathematical regression tests and the pinned Pages actions from the deployed Fall source. Editable HTML, JavaScript, CSS and teaching datasets are under `public/`. The original Quarto and Vite authoring projects remain in the Fall source repository.
