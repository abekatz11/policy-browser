# Policy Browser Data Schema

This document describes the data formats used by the Policy Browser application.

## Overview

The application uses three main data files per policy:
- `policy.json` - The policy text and structure
- `caselaw.json` - Related court rulings
- `commentary.json` - Op-eds, position papers, and analysis

User annotations are stored in localStorage.

---

## Policy Document (`policy.json`)

The main policy document containing all sections.

### Structure

```json
{
  "id": "string",           // Unique identifier (e.g., "eu-dma-2022")
  "title": "string",        // Display title
  "jurisdiction": "string", // e.g., "EU", "US", "UK"
  "type": "string",         // "regulation", "directive", "statute", etc.
  "citation": "string",     // Official citation
  "effectiveDate": "string",// ISO date (YYYY-MM-DD)
  "sourceUrl": "string",    // Link to official source
  "sections": [Section]     // Array of section objects
}
```

### Section Object

Sections use a flat array with parent references (easier to query than deep nesting).

```json
{
  "id": "string",           // Human-readable, stable ID for linking
  "type": "string",         // Section type (see below)
  "number": "string",       // Display number (e.g., "1", "I", "a")
  "title": "string|null",   // Section title (null if none)
  "content": "string|null", // Text content (null for container sections)
  "parentId": "string|null" // ID of parent section (null for top-level)
}
```

### Section Types

**EU Regulations:**

| Type | Description | Example |
|------|-------------|---------|
| `recital` | Preamble/whereas clauses | Recital (1), Recital (2) |
| `chapter` | Major division | Chapter I, Chapter II |
| `article` | Main numbered provision | Article 1, Article 2 |
| `paragraph` | Numbered paragraph within article | Article 1(1), Article 1(2) |
| `subparagraph` | Lettered subdivision | Article 1(1)(a) |
| `point` | Numbered list item | point (i), point (ii) |

**US Statutes:**

| Type | Description | Example |
|------|-------------|---------|
| `section` | Main numbered section | § 230 |
| `subsection` | Lettered subsection | (a), (b), (c) |
| `paragraph` | Numbered paragraph | (1), (2), (3) |
| `subparagraph` | Lettered subparagraph | (A), (B), (C) |

### ID Conventions

IDs should be:
- Lowercase with hyphens
- Hierarchical (reflecting structure)
- Stable (don't change when content changes)

**EU Regulation examples:**
- `recital-1`
- `chapter-1`
- `article-1`
- `article-1-para-1`
- `article-1-para-1-point-a`

**US Statute examples:**
- `section-230`
- `section-230-a`
- `section-230-a-1`
- `section-230-c-2-A`

---

## Case Law (`caselaw.json`)

Court rulings related to the policy.

### Structure

```json
{
  "policyId": "string",     // ID of associated policy
  "cases": [Case]           // Array of case objects
}
```

### Case Object

```json
{
  "id": "string",           // Unique identifier
  "name": "string",         // Case name (e.g., "Google v Commission")
  "court": "string",        // Full court name
  "date": "string",         // Decision date (YYYY-MM-DD)
  "citation": "string",     // Official citation
  "summary": "string",      // Brief summary of holding
  "outcome": "string",      // Short outcome description
  "sourceUrl": "string",    // Link to full text
  "linkedSections": [string], // Array of section IDs
  "relevance": "string"     // Why this case matters
}
```

---

## Commentary (`commentary.json`)

Analysis, op-eds, and position papers about the policy.

### Structure

```json
{
  "policyId": "string",     // ID of associated policy
  "items": [CommentaryItem] // Array of commentary items
}
```

### Commentary Item Object

```json
{
  "id": "string",           // Unique identifier
  "title": "string",        // Title of the piece
  "author": "string",       // Author or organization name
  "authorType": "string",   // Type of author (see below)
  "date": "string",         // Publication date (YYYY-MM-DD)
  "sourceUrl": "string",    // Link to full text
  "stance": "string",       // Author's position (see below)
  "excerpt": "string",      // Key quote or summary
  "linkedSections": [string], // Array of section IDs
  "tags": [string]          // Topic tags
}
```

### Author Types

| Type | Description |
|------|-------------|
| `academic` | University researchers, scholars |
| `advocacy` | NGOs, civil society organizations |
| `industry` | Companies, trade associations |
| `government` | Government officials, agencies |
| `journalism` | News outlets, journalists |
| `legal` | Law firms, legal analysts |

### Stance Values

| Stance | Description |
|--------|-------------|
| `supportive` | Favors the policy |
| `critical` | Opposes or criticizes the policy |
| `neutral` | Objective analysis without taking sides |
| `mixed` | Both supportive and critical elements |

---

## User Annotations (localStorage)

User-created notes stored locally in the browser.

### Storage Key

`policy-annotations-{policyId}`

### Structure

```json
{
  "policyId": "string",
  "annotations": [Annotation]
}
```

### Annotation Object

```json
{
  "id": "string",           // UUID
  "sectionId": "string",    // ID of annotated section
  "textRange": {            // Character offsets within section content
    "start": number,
    "end": number
  },
  "highlightedText": "string", // The selected text (for display if offsets shift)
  "content": "string",      // User's note
  "createdAt": "string",    // ISO timestamp
  "updatedAt": "string",    // ISO timestamp
  "tags": [string]          // User-defined tags
}
```

### Annotation Tags (Suggested)

- `question` - Something unclear
- `important` - Key provision
- `contradiction` - Conflicts with something
- `todo` - Need to research further
- `example` - Real-world application

---

## Adding a New Policy

To add a new policy:

1. Create a new directory under `data/policies/` (e.g., `data/policies/us-ada/`)
2. Create `policy.json` following the schema above
3. Create `caselaw.json` (can have empty `cases` array)
4. Create `commentary.json` (can have empty `items` array)
5. Update the policy selector in the UI (future feature)

---

## Validation

JSON files should be validated against these schemas before use. The application will gracefully handle missing optional fields but will fail on malformed data.

Required fields:
- Policy: `id`, `title`, `sections`
- Section: `id`, `type`
- Case: `id`, `name`, `linkedSections`
- Commentary: `id`, `title`, `linkedSections`
- Annotation: `id`, `sectionId`, `content`
