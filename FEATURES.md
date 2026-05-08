# VidScreener — Product Features

VidScreener is an AI-assisted video evaluation platform that transforms unstructured video submissions into structured, explainable, and scalable assessments. It serves admissions programs, hiring pipelines, and fellowship selection — anywhere organizations need to screen many video submissions efficiently.

---

## Table of Contents

1. [Platform Overview](#platform-overview)
2. [User Roles & Access](#user-roles--access)
3. [Authentication & Security](#authentication--security)
4. [Organization Management](#organization-management)
5. [Project Management](#project-management)
6. [Rubric Builder](#rubric-builder)
7. [Form Builder](#form-builder)
8. [Video Submission & Upload](#video-submission--upload)
9. [AI Pipeline — Stage 1: Transcription & Pre-screening](#ai-pipeline--stage-1-transcription--pre-screening)
10. [AI Pipeline — Stage 2: Rubric Scoring & Evidence Grounding](#ai-pipeline--stage-2-rubric-scoring--evidence-grounding)
11. [Evaluator Review Queue](#evaluator-review-queue)
12. [Evaluator Review Interface](#evaluator-review-interface)
13. [Submitter Portal](#submitter-portal)
14. [Video Assignment & Management](#video-assignment--management)
15. [Analytics Dashboard](#analytics-dashboard)
16. [Pipeline Monitoring & Retry](#pipeline-monitoring--retry)
17. [GCP Alternative Pipeline](#gcp-alternative-pipeline)
18. [Tech Stack Summary](#tech-stack-summary)

---

## Platform Overview

VidScreener replaces fragmented manual workflows (SharePoint folders, Excel spreadsheets, manual downloads) with one unified system combining multimodal AI with human evaluators.

### Landing Page

```
/ → app/page.tsx + app/components/HomeLanding.tsx
```

- Hero section with brand messaging and call-to-action
- Feature highlights with explainability, human-in-the-loop, and rubric-driven evaluation
- Color palette: coral-red primary (#F05438), black backgrounds, white text

---

## User Roles & Access

| Role | Capabilities |
|------|-------------|
| **Admin** | Create orgs, manage projects, configure rubrics/forms, assign evaluators, view analytics |
| **Evaluator** | Review assigned videos, use AI chat assistant, submit final scores |
| **Submitter** | Browse public programs, fill forms, upload videos, track application status |
| **Reviewer** | Same as Evaluator — focused review workflow |

Role-based routing on login redirects users to their appropriate portal.

---

## Authentication & Security

### Auth Flow

- **Register** — `/register` — Email, password, name, phone, role selection (admin / evaluator / submitter)
- **Login** — `/login` — Email + password → JWT issued as HTTP-only cookie
- **Forgot Password** — `/forgot-password` — Token-based reset flow
- **Reset Password** — `/reset-password?token=...` — Token verified, password updated
- **Logout** — `/logout` — Clears JWT cookie

JWT stored as `token=...; Path=/; HttpOnly; SameSite=None; Secure` cookie. Middleware at `app/middleware.ts` protects `/dashboard/*` routes by verifying JWT on every request.

### API Endpoints (Cloudflare Worker)

| Endpoint | Handler |
|----------|---------|
| `POST /api/auth/register` | Creates user, seeds role if first admin |
| `POST /api/auth/login` | Validates credentials, issues JWT cookie |
| `POST /api/auth/logout` | Clears cookie |
| `POST /api/auth/forgot-password` | Generates token, stores hash in `password_reset_tokens` |
| `POST /api/auth/reset-password` | Validates token, updates password |

---

## Organization Management

### Admin Setup Flow

New admins without an organization see a "Setup Required" screen with **Create Organization** form.

```
/dashboard → app/dashboard/page.tsx
  └── CreateOrganizationForm (when no org exists)
```

### Organization Features

- Create organization with name
- Add/remove admin users
- Transfer superadmin role
- Exit organization (admin loses access, not deletion)
- View organization-level users and roles

### API Endpoints

| Endpoint | Handler |
|----------|---------|
| `POST /api/organization/create` | Creates org, sets creator as superadmin |
| `GET /api/organization/admins` | Lists all admins in org |
| `POST /api/organization/admins/add` | Invites new admin by email |
| `POST /api/organization/admins/remove` | Removes admin |
| `POST /api/organization/rename` | Renames org |
| `POST /api/organization/superadmin/transfer` | Transfers superadmin to another admin |
| `GET /api/organization/users` | Lists all users in org |
| `PATCH /api/organization/users/{id}/role` | Updates user role |
| `DELETE /api/organization/users/{id}` | Deletes user |

---

## Project Management

### Projects List

```
/dashboard/projects → app/dashboard/projects/page.tsx
```

- Grid of project cards with name, description, video count, evaluator count, creation date
- Status badge (active/paused)
- Quick actions: View, Edit, Rubrics, Form, Videos

### Project Detail

```
/dashboard/projects/[projectId] → app/dashboard/projects/[projectId]/page.tsx
```

- Project name, description, status
- Tabs: Overview, Rubrics, Form, Videos, Assign Videos
- Overview shows stats: total videos, pending reviews, completed, assigned evaluators
- Share form button to invite submitters

### Admin Project View

![Admin Flow — project overview, rubrics, videos, and evaluator assignment](docs/screenshots/admin.gif)

The admin dashboard provides a complete project workspace with metric cards for total videos, evaluators assigned, pending reviews, and videos evaluated. From here admins configure rubrics, manage form fields, assign evaluators by email, and monitor video submissions.

### Project Creation (API)

| Endpoint | Handler |
|----------|---------|
| `GET /api/projects` | Lists projects for org |
| `POST /api/projects/create` | Creates project |
| `GET /api/projects/{id}` | Project detail |
| `PATCH /api/projects/{id}` | Updates project |
| `DELETE /api/projects/{id}` | Deletes project |
| `GET /api/projects/{id}/overview` | Stats + context for project page |

---

## Rubric Builder

```
/dashboard/projects/[projectId]/rubrics → app/dashboard/projects/[projectId]/rubrics/page.tsx
```

- Visual rubric editor with drag-friendly grid layout
- Each criterion has: **Title**, **Description**, **Weight %**
- Real-time weight distribution bar — must sum to exactly 100%
- Add/remove rubric rows dynamically
- Save sends `POST /api/projects/{id}/rubrics` with JSON array

### Rubric API

| Endpoint | Handler |
|----------|---------|
| `GET /api/projects/{id}/rubrics` | Gets rubrics for project |
| `POST /api/projects/{id}/rubrics` | Creates/updates all rubrics (full replace) |
| `PATCH /api/projects/{id}/rubrics/{rubricId}` | Updates single rubric |
| `DELETE /api/projects/{id}/rubrics/{rubricId}` | Deletes rubric |

### Rubric Schema (Database)

```typescript
projectRubrics: {
  id, projectId, title, description, weight, sortOrder, createdAt, updatedAt
}
```

---

## Form Builder

```
/dashboard/projects/[projectId]/form → app/dashboard/projects/[projectId]/form/page.tsx
```

Admin creates custom submission forms with configurable fields:

| Field Type | Description |
|------------|-------------|
| `text` | Single-line text input |
| `textarea` | Multi-line text |
| `number` | Numeric input |
| `date` | Date picker |
| `attachment` | File upload (video, images, pdf, zip) |

Each field has a label, type, and optional attachment type restrictions.

### Form API

| Endpoint | Handler |
|----------|---------|
| `GET /api/projects/{id}/form` | Gets form definition |
| `POST /api/projects/{id}/form` | Creates/updates form |
| `POST /api/projects/{id}/form/fields/{index}` | Updates single field |
| `POST /api/projects/{id}/form/fields` | Adds new field |
| `DELETE /api/projects/{id}/form/fields/{index}` | Removes field |
| `POST /api/projects/{id}/form/test-submit` | Test submission (dry run) |

---

## Video Submission & Upload

### Submitter Form Fill

```
/dashboard/submitter/applications/[projectId]/fill → app/dashboard/submitter/applications/[projectId]/fill/page.tsx
```

- Displays project form fields dynamically
- Attaches video and document files
- Progress indicator for upload

### Presigned Upload Flow

1. `POST /api/upload/presigned` — Worker generates R2 presigned PUT URLs
2. Client uploads directly to R2 using presigned URL (bypasses Worker)
3. `POST /api/upload/confirm` — Worker records upload confirmation in database

This avoids Workers bandwidth costs for large video uploads.

### Upload API

| Endpoint | Handler |
|----------|---------|
| `POST /api/upload/presigned` | Generates R2 presigned URLs for attachment |
| `POST /api/upload/confirm` | Confirms upload, creates DB record |

### Attachment Database Schema

```typescript
projectFormSubmissionAttachments: {
  id, submissionId, formFieldKey, r2Key, fileName, fileSize, mimeType,
  attachmentType, pipelineStatus (pending/stage1/stage2/completed/failed),
  assignedEvaluatorId, reviewStatus (unassigned/assigned/reviewed),
  reviewedAt, createdAt
}
```

---

## AI Pipeline — Stage 1: Transcription & Pre-screening

```
wrangler/ai/stage1.ts
```

Stage 1 processes the video through:
1. **Video Transcription** — Sends video URL to Gemini for audio transcription + speaker diarization
2. **Document Extraction** — Analyzes any attached documents (PDF, images)
3. **Pre-screening** — Flags audio quality, compliance issues, language support

### Stage 1 Output Schema

```typescript
{
  videoTranscript: string;        // Full transcript text
  extractedDocuments: Document[]; // Extracted content from attachments
  videoPreScreening: {
    audioQuality: "good" | "fair" | "poor" | "no_audio";
    languageSupported: boolean;
    complianceFlags: string[];
    overallQualityScore: number; // 0-10
  };
}
```

### Stage 1 API

| Endpoint | Handler |
|----------|---------|
| `POST /api/pipeline/submissions/{id}/process` | Triggers full pipeline (Stage 1 → Stage 2) |
| `POST /api/pipeline/videos/{id}/trigger` | Triggers pipeline for specific video |
| `GET /api/pipeline/videos/{id}/status` | Gets pipeline status (stage1/stage2 progress) |
| `POST /api/pipeline/videos/{id}/retry` | Retries failed stage (stage1 or stage2) |

---

## AI Pipeline — Stage 2: Rubric Scoring & Evidence Grounding

```
wrangler/ai/stage2.ts
```

Stage 2 takes Stage 1 output + rubric definitions and runs Gemini to produce:
- **Per-rubric scores** (0-10) with timestamp-grounded evidence
- **Overall weighted score**
- **Confidence timeline** with key moments
- **Strengths and weaknesses** summary

### Stage 2 Output Schema

```typescript
{
  rubricScores: [{
    rubricId: number;
    rubricTitle: string;
    score: number;          // 0-10
    evidence: [{
      timestamp: string;   // "MM:SS" format
      transcriptSnippet: string;
      reasoning: string;
    }];
    confidence: number;    // 0-1
  }];
  overallScore: number;     // Weighted average
  confidenceTimeline: [{
    timestamp: string;
    confidence: number;
    event: string;
  }];
  keyMoments: [{
    timestamp: string;
    type: "strength" | "weakness" | "flag";
    description: string;
  }];
  summary: string;
}
```

### Pipeline Orchestrator

```
wrangler/pipeline/handler.ts
```

`processSubmissionPipeline()` chains Stage 1 → Stage 2:
1. Creates/updates `projectVideoReviewStages` record
2. Runs Stage 1, stores output in `stage1Output`
3. Runs Stage 2, stores output in `stage2Output` + writes to `projectVideoReviews`
4. On failure, sets `stage1Error` / `stage2Error` for retry logic

---

## Evaluator Review Queue

```
/dashboard/review-queue → app/dashboard/review-queue/page.tsx
```

- Lists all videos assigned to the logged-in evaluator
- Grouped by project
- Status badges: **Pending** (amber), **Reviewed** (emerald)
- Stats bar: Total Queue, Active Projects, Pending, Completed
- Quick action: "Start Evaluation" or "View Decision"

![Evaluator Dashboard - review queue showing assigned videos with project grouping and status badges](docs/screenshots/eval.gif)

The evaluator logs in and lands on their review queue, which shows all videos assigned to them grouped by project. Each video card displays a status badge (Pending/Reviewed), the project name, and a quick action button to start or continue evaluation.

### Review Queue API

| Endpoint | Handler |
|----------|---------|
| `GET /api/evaluator/review-queue` | Gets evaluator's assigned videos |
| `GET /api/evaluator/review-queue/{id}` | Gets full review context (video, rubrics, AI scores, form) |

---

## Evaluator Review Interface

```
/dashboard/review-queue/[videoId] → app/dashboard/review-queue/[videoId]/page.tsx
```

A multi-panel evaluation workspace:

### Panels

| Panel | Content |
|-------|---------|
| **AI Review Analysis** | Gemini-generated rubric scores with timestamp evidence, confidence timeline |
| **Human Overrides** | Score inputs per rubric — evaluator can override AI scores |
| **AI Assistant** | Chat interface: "Why low score?", "Summarize video", "What are weaknesses?" |
| **Rubric Specs** | Full rubric descriptions for reference |
| **Submitted Form** | Read-only view of submitter's form responses |
| **Attachments** | Video player + document viewer |


![Evaluator Review Interface - multi-panel workspace with AI review analysis, human overrides, AI assistant chat, and video player](docs/screenshots/eval review.gif)

The evaluator review interface is a multi-panel workspace combining AI-generated rubric scores with timestamp-grounded evidence, a video player with clickable AI timestamp markers, an AI assistant chat panel, and human override score inputs per rubric criterion.
### Video Player

Custom video player with:
- Streaming playback via `GET /api/projects/{id}/videos/{id}/stream`
- Playback timeline scrubber
- Clickable AI timestamp markers for jump-to evidence

### Score Submission

Evaluator rates each rubric (1-10), adds notes per criterion. Submitting saves:
- `rubricBreakdownJson` — evaluator's per-rubric scores + notes
- `aiReviewJson` — full AI analysis from Stage 2
- Updates `reviewStatus` to "reviewed"

### Review API

| Endpoint | Handler |
|----------|---------|
| `POST /api/evaluator/review-queue/{id}/review` | Saves evaluator's review and scores |
| `GET /api/attachments/{id}/open` | Streams attachment (video/image/pdf) |

---

## Submitter Portal

### Explore Page

```
/dashboard/submitter/explore → app/dashboard/submitter/explore/page.tsx
```

Public project listing — submitters browse available programs they can apply to.

### My Applications

```
/dashboard/submitter/applications → app/dashboard/submitter/applications/page.tsx
```

- List of submitted applications with status
- Status: `pending_review`, `in_review`, `reviewed`, etc.

### Application Form

```
/dashboard/submitter/applications/[projectId]/fill → ...
```

- Dynamic form rendered from project's form definition
- File attachments with presigned R2 upload
- Submission confirmation

### Submitter API

| Endpoint | Handler |
|----------|---------|
| `GET /api/submitter/explore` | Lists public projects |
| `GET /api/submitter/applications` | Lists submitter's applications |
| `GET /api/submitter/projects/{id}/form` | Gets form for specific project |
| `POST /api/submitter/projects/{id}/submit` | Final form submission |
| `POST /api/submitter/projects/{id}/create-submission` | Creates submission record + attachments |

---

## Video Assignment & Management

### Assign Videos Page

```
/dashboard/projects/[projectId]/assign-videos → app/dashboard/projects/[projectId]/assign-videos/page.tsx
```

- Bulk assign videos to evaluators
- Shows unassigned videos with one-click assign
- Per-evaluator workload view

### Video Management (Admin)

```
/dashboard/videos → app/dashboard/videos/page.tsx
/dashboard/projects/[projectId]/videos → ...
```

- Admin browses all video submissions
- Grouped by project
- Shows pipeline status, assigned evaluator, review status

### Assignment API

| Endpoint | Handler |
|----------|---------|
| `GET /api/projects/{id}/videos` | Lists videos for project |
| `GET /api/projects/{id}/videos/assignment` | Assignment context (evaluators + unassigned count) |
| `POST /api/projects/{id}/videos/assign` | Bulk assign videos to evaluator |
| `POST /api/projects/{id}/videos/unassign` | Unassign videos |
| `GET /api/admin/videos` | Admin: all videos grouped by project |
| `POST /api/projects/{id}/evaluators/assign` | Assign evaluator to project |
| `POST /api/projects/{id}/evaluators/remove` | Remove evaluator from project |

---

## Analytics Dashboard

```
/dashboard/analytics → app/dashboard/analytics/page.tsx
```

- Organization-level metrics
- Per-project video counts and review completion rates
- AI vs Human score deviation trends
- Evaluator workload distribution

---

## Pipeline Monitoring & Retry

### Status Tracking

`projectVideoReviewStages` table tracks:
- `stage1Status`: `pending` | `running` | `completed` | `failed`
- `stage2Status`: `pending` | `running` | `completed` | `failed`
- `stage1Output` / `stage2Output`: JSON strings with full output
- `stage1Error` / `stage2Error`: Error messages
- `stage1Retries` / `stage2Retries`: Retry counters
- `stage1CompletedAt` / `stage2CompletedAt`: Timestamps

### Retry Logic

`POST /api/pipeline/videos/{id}/retry` accepts `{ stage: "stage1" | "stage2" }` — reruns only the specified failed stage, preserving the other stage's output.

---

## GCP Alternative Pipeline

```
backend/
├── main.py              # CLI entry point
├── config.py            # Config loader from .env
├── src/
│   ├── d1_client.py     # D1 REST API client (read/write submissions)
│   ├── r2_client.py     # R2 storage client (fetch videos + attachments)
│   ├── gcs_bridge.py    # Upload to GCS for processing
│   ├── cleanup.py       # GCS cleanup after processing
│   └── observability.py # Langfuse tracing
├── rubrics/
│   └── default_rubric.py # Default rubric definitions
└── requirements.txt
```

This Python pipeline provides an alternative to Cloudflare Workers AI:
1. Fetches video from R2
2. Uploads to Google Cloud Storage
3. Uses **Cloud Speech-to-Text V2** for transcription
4. Uses **Gemini 1.5 Pro** for rubric grading
5. Writes evaluation results back to D1 via REST API
6. Cleans up GCS after processing

---

## Tech Stack Summary

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 16.1.6 (App Router), React 19.2.3, TypeScript 5, Tailwind CSS v4 |
| **Backend** | Cloudflare Workers (TypeScript), Next.js API Routes as proxy |
| **Auth** | JWT (jose + jsonwebtoken), bcryptjs, HTTP-only cookies |
| **Database** | Cloudflare D1 (SQLite edge), Drizzle ORM |
| **Storage** | Cloudflare R2 (video + file storage) |
| **AI (Primary)** | Cloudflare Workers AI + Gemini via REST API |
| **AI (Alt)** | Python GCP — Speech-to-Text V2, Gemini 1.5 Pro |
| **Queue** | Cloudflare Queues (`vidscreener-pipeline`) |
| **Deployment** | Cloudflare Workers (backend) + Vercel (Next.js frontend) |

### Database Schema (14 Tables)

| Table | Purpose |
|-------|---------|
| `roles` | User roles (admin, evaluator, submitter, reviewer) |
| `organizations` | Multi-tenant org structure |
| `users` | All users linked to role + org |
| `projects` | Evaluation projects owned by an org |
| `projectRubrics` | Configurable criteria with weights and sort order |
| `projectForms` | Custom submission form definition per project |
| `projectFormSubmissions` | Submitter responses to a form |
| `projectFormSubmissionAttachments` | Files (videos, docs) stored in R2; pipeline status tracked |
| `projectVideoReviewStages` | Stage 1 + Stage 2 pipeline status tracking |
| `projectFormShares` | Tracks invited submitters per project |
| `projectVideoReviews` | Stores rubric breakdown + AI review JSON per video |
| `evaluators` | Evaluators (internal or external) linked to orgs |
| `projectEvaluators` | Assignment of evaluators to projects |
| `passwordResetTokens` | Password reset token storage |

---

## Key Design Principles

1. **Explainability-first** — Every AI score is grounded with exact timestamp + transcript snippet evidence
2. **Human-in-the-loop** — AI does the first pass; humans finalize every decision
3. **Rubric-driven** — All evaluations are structured around admin-configured criteria with weighted scoring
4. **Multi-tenant, scalable** — Supports many organizations, projects, and evaluators simultaneously
5. **Trust through grounding** — No black-box decisions; all AI claims are auditable and contestable
6. **Dark mode only** — Black backgrounds, coral-red accents, white text — brand-consistent UI

---

*Generated from codebase analysis — May 2026*