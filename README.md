# Sholit Technologies PLC

Engineering the Digital Future.

## Local development

The monorepo contains a Next.js App Router frontend in `apps/web` and a FastAPI backend in `apps/api`. Use Node.js 22 and Python 3.12.

From `apps/web`, run `npm install` and `npm run dev`. The frontend runs on port 3000. Run `npm run typecheck` and `npm run build` to check it.

From `apps/api`, create and activate a Python virtual environment, run `python -m pip install -r requirements-dev.txt`, and run `python -m uvicorn app.main:app --reload`. The API runs on port 8000, with a health endpoint at `/health` and OpenAPI documentation at `/docs`. Run `python -m pytest` from the same directory.

See [the implementation roadmap](docs/roadmap.md) for the delivery sequence.

