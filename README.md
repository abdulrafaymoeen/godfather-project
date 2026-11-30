# <sub>Console</sub> Godfather Project

**Project date** · May 2026

**Non-working legacy test build** by AbdulRafay Moeen.

An early prototype for coordinating software development with multiple AI roles. The Next.js dashboard explores mission briefs, agent configuration, workflow visualization, activity logs, and cost tracking. The FastAPI source captures the initial mission and agent data models and a basic planning graph.

This repository archives the test-stage frontend and backend source. The planning and delegation workflow remains incomplete. The public snapshot omits shell execution adapters and disables workspace file scanning and embedding endpoints. Remote model calls are off by default.

The release excludes credentials, private agent prompt profiles and local configuration, databases, logs, and generated assets.

![Godfather Project dashboard in preview mode](docs/screenshot.png)

## View the dashboard

In `frontend`, install the locked dependencies with `npm ci`. Set `NEXT_PUBLIC_GODFATHER_PREVIEW=1` in your environment and run `npm run dev`. Open [the local dashboard](http://127.0.0.1:3000/). This mode serves the interface with backend requests and agent execution disconnected. Browse **Command Center**, **Agent Flow**, and **Agent Studio** to see the mission, workflow, and agent design views.

## License

AbdulRafay Moeen’s original code is covered by the [Console Personal Use License](LICENSE). Personal use and testing are free. Commercial use requires prior written permission. Third-party dependencies retain their own terms.
