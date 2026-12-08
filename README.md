# RiskRelay

**See vendor risk where it actually lives: in the connections.**

RiskRelay helps third-party risk teams understand how vendors and their suppliers connect to the business, prioritize reviews, and follow risk from procurement through assurance.

[Open the application](https://riskrelay-app.lovable.app)

## The problem

Vendors are usually reviewed one at a time. But several business tools may depend on the same cloud provider or supplier. A problem at that shared provider can affect multiple vendors at once, even when each vendor looks acceptable on its own.

RiskRelay brings those relationships into one view, helping teams answer:

- Which vendors deserve attention first?
- Where do several vendors rely on the same supplier?
- If a provider has a problem, which other vendors could be affected?
- Which security reports are missing or out of date?
- What needs to happen before a vendor is approved or renewed?

## Key features

| Feature                             | What it helps you do                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Supply chain map**                | Explore vendor dependencies, with a most-to-least-risky ranking and a plain-language legend.                                   |
| **Connected risk and blast radius** | Compare a vendor's own risk with risk inherited through dependencies, and see which vendors rely on it directly or indirectly. |
| **Shared supplier visibility**      | Identify suppliers used by multiple vendors and inspect the vendors connected to each one.                                     |
| **Honest link sources**             | Distinguish listed relationships from assumed demo links; see public source URLs where available.                              |
| **Review priorities**               | Find approaching renewals, incomplete assessments, ownership gaps, and other review triggers.                                  |
| **Evidence follow-up**              | Open the out-of-date or missing evidence list, jump to a vendor, and record updated evidence details.                          |
| **Vendor lifecycle**                | Track Intake, Due diligence, Contract, Assurance, and Monitoring for each vendor.                                              |
| **Risk summaries and advice**       | Read exposure factors, suggested mitigation actions, and on-demand AI summaries with generation timestamps.                    |
| **Approval decisions**              | Approve a vendor or approve with conditions that require a written action plan.                                                |
| **Threat checks**                   | Run an on-demand check against the CISA Known Exploited Vulnerabilities catalog for potential vendor matches.                  |
| **Portfolio reports**               | Build a summary from current in-app vendor and evidence edits, then print or save it as a PDF.                                 |
| **Vanta refresh**                   | Fetch a fresh vendor snapshot and compare supported fields when Vanta credentials are configured.                              |
| **Personal preferences**            | Use light, dark, or automatic appearance, and view your Lovable workspace profile.                                             |

## Quick demo

1. Open **Overview** and select a high-risk vendor on the map.
2. Inspect its dependencies, affected vendors, and whether each relationship is listed or assumed.
3. Open **Needs attention** to see the reviews that should happen next.
4. Open **Out-of-date reports**, select a vendor, and record an updated report's details.
5. Check the vendor's lifecycle status and recommended actions.
6. Open **Reports** to see the portfolio summary and use **Print / save as PDF**.

## Data and scope

The prototype starts with **13 vendors** from a vendor export dated **November 12, 2026**, plus two SOC 2 report records. Bundled supplier lists come from a Vanta export and additional public-source research.

- Vanta supplier data takes precedence where it is already available.
- Entra and Slack supplier lists are marked **partial**.
- Microsoft Azure, Kestrel Ledger Technologies, and Lumenrift Analytics are marked **No subprocessor data**. This means dependencies are unknown, not that none exist.
- **Listed links** are backed by the supplied supplier lists. **Assumed links** are illustrative relationships that still need confirmation.
- The map traverses recorded dependencies across multiple hops; it does not discover every third-to-nth-party relationship automatically.

### Important limitations

This is a hackathon prototype, not a production system of record.

- **Browser-local changes:** vendor/evidence edits, approvals, AI results, Vanta snapshots, and preferences are saved in the current browser, not shared across a team. Clearing browser storage removes them.
- **Evidence records, not uploads:** adding evidence records its name, type, and covered period; it does not upload or store the actual document.
- **Fixed sample date:** core risk and evidence calculations use November 12, 2026 as their reference date. Evidence is considered out of date after 180 days, and approaching renewals use a 90-day window.
- **Limited Vanta synchronization:** the refresh button reads the Vanta REST API on demand. It is not a live MCP connection, scheduled sync, or write-back integration. Refreshed snapshots show supported field differences but do not automatically replace the risk engine's data, map, or reports.
- **AI context:** AI summaries use bundled vendor context assembled on the server, not the latest browser-local edits or refreshed Vanta snapshots. Review suggestions before making decisions.
- **Threat matching:** CISA catalog matches are review signals, not proof that a vendor or your environment is vulnerable.
- **Identity and roles:** profile identity comes from the signed-in Lovable workspace user. The self-selected role is a browser preference and does not grant permissions. Outside Lovable's identity context, the profile may show no signed-in user.

## Technology

- **TanStack Start and TanStack Router** — application framework, routing, and server functions
- **React 19 and TypeScript** — interface and typed application logic
- **Vite** — development and build tooling
- **Tailwind CSS v4 and Radix UI** — styling and interface primitives
- **TanStack Query** — query infrastructure
- **Vitest and Testing Library** — risk-rule and application tests
- **Lovable AI gateway** — server-side AI summaries
- **Cloudflare Worker target** — published server runtime

## Local development

### Prerequisites

- [Bun](https://bun.sh/) installed
- A local clone of this repository
- Optional server-side credentials for AI summaries and Vanta refresh

From the repository root:

```sh
bun install
bun run dev
```

Open the local address printed by Vite. Most views work from the bundled data without external credentials. Lovable workspace identity requires a Lovable session context and is not a standalone local login system.

### Commands

```sh
# Run tests with limited parallelism
bun run test --maxWorkers=2

# Watch tests while developing
bun run test:watch

# Check code style
bun run lint

# Format the project
bun run format

# Create a production build outside the Lovable editor
bun run build

# Preview the production build locally
bun run preview
```

### Optional integrations

Configure these as server-side secrets in the hosting environment. In Lovable, use **Project Settings → Secrets**.

| Secret                | Purpose                                                        |
| --------------------- | -------------------------------------------------------------- |
| `LOVABLE_API_KEY`     | Authorizes AI summary requests through the Lovable AI gateway. |
| `VANTA_CLIENT_ID`     | Identifies the Vanta application used for vendor refresh.      |
| `VANTA_CLIENT_SECRET` | Authenticates that Vanta application.                          |

Vanta refresh requests the `vanta-api.all:read` scope. Without these credentials, the bundled sample views still work, while the affected integration reports that it is not configured.

**Never commit credentials, paste them into browser code, or prefix private secrets with `VITE_`.** Before making the repository public, review bundled vendor data for confidential information and confirm that you have permission to share it.

## Project structure

```text
src/
├── components/tprm/       Vendor maps, summaries, approvals, and shared UI
├── data/                  Bundled vendor, relationship, and supplier data
├── lib/
│   ├── risk.ts            Exposure, review triggers, actions, and lifecycle rules
│   ├── fourth.ts          Supplier lists, source metadata, and shared suppliers
│   ├── supply-chain.ts    Dependency graph and connected-risk calculations
│   ├── vendor-updates.ts  Browser-local vendor and evidence updates
│   ├── report.ts          Portfolio summaries derived from application data
│   ├── ai-summary.*       Server-side AI context and generation
│   ├── vanta-sync.*       On-demand Vanta REST API reads
│   └── session.ts         Lovable workspace identity access
├── routes/                Overview, vendors, reviews, evidence, reports, profile
├── test/                  Shared test setup and routing tests
└── styles.css             Theme tokens and global styles
```

Risk logic is kept in pure functions with tests alongside the modules so its assumptions and calculations can be inspected. Server-specific helpers use `*.server.ts` files under `src/lib/`. See [AGENTS.md](./AGENTS.md) for repository conventions.

## Working with Lovable and GitHub

The application was built with [Lovable](https://lovable.dev). Continue editing it in Lovable or connect a GitHub repository through Lovable's project settings to work locally and synchronize changes.

Sharing source code on GitHub does not publish the running application. Use Lovable's publishing controls to update the hosted app separately.
