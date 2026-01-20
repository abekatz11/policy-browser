# Policy Browser & Annotation Tool

A web-based tool for browsing, annotating, and linking legal/regulatory texts with case law and commentary.

## Included Policies

- **EU Digital Markets Act (2022)** - EU regulation governing digital gatekeepers
- **US Communications Decency Act (1996)** - Section 230 platform immunity law

## Features

- **Multi-Policy Support**: Switch between policies using the dropdown selector
- **Hierarchical Policy Display**: View policy text organized by chapters, articles, paragraphs, and points
- **Table of Contents**: Collapsible navigation sidebar with section hierarchy
- **Case Law Integration**: View court rulings related to specific policy sections
- **Commentary Panel**: Browse analysis and position papers with filtering by stance and author type
- **User Annotations**: Create personal notes on selected text (stored in localStorage)
- **Full-Text Search**: Search across policy content
- **Deep Linking**: Share links to specific sections via URL hash
- **Responsive Design**: Works on desktop and mobile devices

## Getting Started

### Running Locally

Since this is a static web application that loads JSON files, you need to serve it through a web server (not just open the HTML file directly) to avoid CORS issues.

**Option 1: Python (built-in)**
```bash
cd policy-browser
python3 -m http.server 8000
# Open http://localhost:8000
```

**Option 2: Node.js**
```bash
npx serve policy-browser
# Open http://localhost:3000
```

**Option 3: VS Code Live Server**
Install the "Live Server" extension and click "Go Live" in the status bar.

### File Structure

```
policy-browser/
├── index.html              # Main application
├── css/
│   └── styles.css          # All styles
├── js/
│   ├── app.js              # Main application logic
│   ├── data-loader.js      # JSON loading & caching
│   └── annotations.js      # Annotation handling (localStorage)
├── data/
│   ├── schema.md           # Documentation of data formats
│   └── policies/
│       ├── eu-dma/
│       │   ├── policy.json      # DMA policy text & structure
│       │   ├── caselaw.json     # Related court rulings
│       │   └── commentary.json  # Op-eds, position papers
│       └── us-cda/
│           ├── policy.json      # CDA Section 230 text
│           ├── caselaw.json     # Section 230 case law
│           └── commentary.json  # Commentary & analysis
└── README.md
```

## Data Architecture

### Key Design Decisions

1. **Flat Array with Parent References**: Sections use a flat array with `parentId` references rather than deep nesting. This makes querying and filtering easier.

2. **Separation of Concerns**: Policy text, case law, and commentary are stored in separate JSON files, linked by section IDs.

3. **Text-Range Annotations**: User annotations store character offsets within section content (Sefaria-style), plus the highlighted text for display resilience.

4. **Extensible Schema**: The data structure supports any policy document - just add a new folder under `data/policies/`.

### Data Models

See `data/schema.md` for complete documentation of all data formats.

## Adding a New Policy

1. Create a new folder under `data/policies/` (e.g., `data/policies/us-ada/`)
2. Create `policy.json` with the policy structure
3. Create `caselaw.json` (can have empty `cases` array)
4. Create `commentary.json` (can have empty `items` array)
5. Add the policy to the `POLICIES` object in `js/app.js`

### Section Types

**EU Regulations:**

| Type | Description | Example |
|------|-------------|---------|
| `recital` | Preamble clauses | Recital (1) |
| `chapter` | Major division | Chapter I |
| `article` | Main provision | Article 1 |
| `paragraph` | Numbered paragraph | Article 1(1) |
| `subparagraph` | Lettered subdivision | Article 1(1)(a) |
| `point` | Numbered list item | point (i) |

**US Statutes:**

| Type | Description | Example |
|------|-------------|---------|
| `section` | Main numbered section | Section 230 |
| `subsection` | Lettered subsection | (a), (b) |
| `paragraph` | Numbered paragraph | (1), (2) |
| `subparagraph` | Lettered subparagraph | (A), (B) |

## Usage Guide

### Navigating the Policy

- Click sections in the Table of Contents to jump to them
- Use the search box to find text across all sections
- Click chapter/article toggles to expand/collapse in TOC

### Creating Annotations

1. Select text within any section's content
2. Click "Add Note" in the popup
3. Enter your note and optionally add tags
4. Click Save

Annotations are stored in your browser's localStorage and persist across sessions.

### Viewing Related Content

- **Case Law**: Click any case card in the right panel to see details
- **Commentary**: Use the dropdown filters to filter by stance or author type
- **Inline Links**: Some sections show related cases/commentary directly below the text

### Deep Linking

Share links to specific sections using URL hashes:
- `#article-5` - Links to Article 5
- `#article-6-para-3` - Links to Article 6, paragraph 3

## Technical Notes

### Browser Compatibility

- Modern browsers (Chrome, Firefox, Safari, Edge)
- Requires JavaScript enabled
- Uses ES6+ features (no transpilation)

### localStorage Usage

User annotations are stored under the key `policy-annotations-{policyId}`. For the DMA, this is `policy-annotations-eu-dma-2022`.

To export your annotations:
```javascript
Annotations.exportAnnotations('eu-dma-2022')
```

To clear annotations:
```javascript
Annotations.clearAnnotations('eu-dma-2022')
```

### Caching

- Policy data is cached in memory after first load
- Use `DataLoader.clearCache()` to force reload

## Future Enhancements

- Multi-policy support with policy switcher
- Cross-policy linking and comparison
- Export annotations to PDF/Markdown
- Collaborative annotations (requires backend)
- Full-text search with highlighting
- Citation network visualization

## License

MIT License - feel free to adapt for your own policy analysis needs.
