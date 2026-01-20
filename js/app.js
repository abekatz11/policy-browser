/**
 * Policy Browser Application
 * Main application logic for rendering and interacting with policy documents.
 */

const App = (function() {
    // Available policies
    const POLICIES = {
        'eu-dma': { name: 'EU Digital Markets Act', folder: 'eu-dma', jurisdiction: 'EU' },
        'us-cda': { name: 'US Communications Decency Act', folder: 'us-cda', jurisdiction: 'US' }
    };

    // Current state
    let currentPolicy = null;
    let currentCaseLaw = null;
    let currentCommentary = null;
    let currentPolicyId = null;

    // DOM element references
    const elements = {
        policyList: null,           // #policy-list
        detailPlaceholder: null,    // #detail-placeholder
        detailContent: null,        // #detail-content
        detailHeader: null,         // #detail-header
        tocPanel: null,             // #toc-panel
        contentPanel: null,         // #content-panel
        relatedContent: null,       // #related-content
        searchInput: null,          // #search-input
        modal: null,                // #modal
        stanceFilter: null,
        authorTypeFilter: null
    };

    /**
     * Initialize the application
     */
    async function init() {
        // Cache DOM elements
        elements.policyList = document.getElementById('policy-list');
        elements.detailPlaceholder = document.getElementById('detail-placeholder');
        elements.detailContent = document.getElementById('detail-content');
        elements.detailHeader = document.getElementById('detail-header');
        elements.tocPanel = document.getElementById('toc-panel');
        elements.contentPanel = document.getElementById('content-panel');
        elements.relatedContent = document.getElementById('related-content');
        elements.searchInput = document.getElementById('search-input');
        elements.modal = document.getElementById('modal');

        // Set up event listeners
        setupEventListeners();

        // Render policy list
        renderPolicyList();

        // Check URL for policy parameter and auto-select
        const urlParams = new URLSearchParams(window.location.search);
        const policyParam = urlParams.get('policy');
        if (policyParam && POLICIES[policyParam]) {
            await selectPolicy(policyParam);
        }

        // Handle initial hash (if policy was selected)
        if (currentPolicyId) {
            handleHashChange();
        }
    }

    /**
     * Render the policy list in the left panel
     */
    function renderPolicyList() {
        if (!elements.policyList) return;

        elements.policyList.innerHTML = Object.entries(POLICIES)
            .map(([id, info]) => `
                <div class="policy-row${id === currentPolicyId ? ' selected' : ''}"
                     data-policy-id="${id}">
                    <div class="policy-row-title">${info.name}</div>
                    <div class="policy-row-meta">
                        <span class="policy-row-jurisdiction">${info.jurisdiction}</span>
                    </div>
                </div>
            `).join('');

        // Add click handlers
        elements.policyList.querySelectorAll('.policy-row').forEach(row => {
            row.addEventListener('click', () => selectPolicy(row.dataset.policyId));
        });
    }

    /**
     * Select and load a policy
     * @param {string} policyId - Policy ID to select
     */
    async function selectPolicy(policyId) {
        if (!POLICIES[policyId]) return;
        if (policyId === currentPolicyId && currentPolicy) return;

        // Update selection UI in policy list
        elements.policyList.querySelectorAll('.policy-row').forEach(row => {
            row.classList.toggle('selected', row.dataset.policyId === policyId);
        });

        // Show detail panel, hide placeholder
        elements.detailPlaceholder.style.display = 'none';
        elements.detailContent.style.display = 'flex';

        // Update URL
        const url = new URL(window.location);
        url.searchParams.set('policy', policyId);
        window.history.pushState({}, '', url);

        // Load and render the policy
        await loadPolicyData(policyId);
    }

    /**
     * Set up event listeners
     */
    function setupEventListeners() {
        // Search
        if (elements.searchInput) {
            elements.searchInput.addEventListener('input', debounce(handleSearch, 300));
        }

        // Hash changes for deep linking
        window.addEventListener('hashchange', handleHashChange);

        // Text selection for annotations
        document.addEventListener('mouseup', handleTextSelection);

        // Close modal on outside click
        if (elements.modal) {
            elements.modal.addEventListener('click', (e) => {
                if (e.target === elements.modal) {
                    closeModal();
                }
            });
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal();
            }
        });
    }

    /**
     * Load policy data
     * @param {string} policyId - Policy folder name
     */
    async function loadPolicyData(policyId) {
        try {
            showLoading();

            const data = await DataLoader.loadAll(policyId);
            currentPolicy = data.policy;
            currentCaseLaw = data.caselaw;
            currentCommentary = data.commentary;
            currentPolicyId = policyId;

            // Render detail header
            renderDetailHeader();

            // Render UI
            renderTableOfContents();
            renderContent();
            renderRelatedPanel();

            hideLoading();
        } catch (error) {
            console.error('Failed to load policy data:', error);
            showError('Failed to load policy data. Please try again.');
        }
    }

    /**
     * Render the detail header with policy title and metadata
     */
    function renderDetailHeader() {
        if (!elements.detailHeader || !currentPolicy) return;

        elements.detailHeader.innerHTML = `
            <h2 class="detail-title">${escapeHtml(currentPolicy.title)}</h2>
            <div class="detail-meta">
                <span class="citation">${escapeHtml(currentPolicy.citation)}</span>
                <span class="effective-date">Effective: ${formatDate(currentPolicy.effectiveDate)}</span>
                <a href="${currentPolicy.sourceUrl}" target="_blank" class="source-link">Official Source</a>
            </div>
        `;
    }

    /**
     * Render the table of contents
     */
    function renderTableOfContents() {
        if (!elements.tocPanel || !currentPolicy) return;

        const tree = DataLoader.buildSectionTree(currentPolicy);
        const html = buildTocHtml(tree);

        elements.tocPanel.innerHTML = `
            <div class="toc-header">
                <h3>Contents</h3>
            </div>
            <div class="toc-body">
                ${html}
            </div>
        `;

        // Add click handlers
        elements.tocPanel.querySelectorAll('.toc-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const sectionId = link.dataset.sectionId;
                scrollToSection(sectionId);
            });
        });

        // Add toggle handlers for collapsible sections
        elements.tocPanel.querySelectorAll('.toc-toggle').forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const item = toggle.closest('.toc-item');
                item.classList.toggle('collapsed');
            });
        });
    }

    /**
     * Build TOC HTML recursively
     * @param {Array} sections - Section tree
     * @param {number} depth - Current depth
     * @returns {string} HTML string
     */
    function buildTocHtml(sections, depth = 0) {
        if (!sections.length) return '';

        const items = sections.map(section => {
            const hasChildren = section.children && section.children.length > 0;
            const displayText = getTocDisplayText(section);

            return `
                <li class="toc-item toc-depth-${depth} toc-type-${section.type}${hasChildren ? ' has-children collapsed' : ''}">
                    <div class="toc-item-content">
                        ${hasChildren ? '<span class="toc-toggle">&#9660;</span>' : ''}
                        <a href="#${section.id}" class="toc-link" data-section-id="${section.id}">
                            ${displayText}
                        </a>
                    </div>
                    ${hasChildren ? `<ul class="toc-children">${buildTocHtml(section.children, depth + 1)}</ul>` : ''}
                </li>
            `;
        }).join('');

        return `<ul class="toc-list toc-depth-${depth}">${items}</ul>`;
    }

    /**
     * Get display text for TOC item
     * @param {Object} section - Section object
     * @returns {string} Display text
     */
    function getTocDisplayText(section) {
        switch (section.type) {
            case 'recital':
                return `Recital (${section.number})`;
            case 'chapter':
                return `Chapter ${section.number}${section.title ? ` - ${section.title}` : ''}`;
            case 'article':
                return `Article ${section.number}${section.title ? ` - ${section.title}` : ''}`;
            case 'section':
                return `\u00A7 ${section.number}${section.title ? ` ${section.title}` : ''}`;
            case 'subsection':
                return `${section.number}${section.title ? ` ${section.title}` : ''}`;
            case 'paragraph':
                return section.title ? `${section.number} ${section.title}` : `Paragraph ${section.number}`;
            case 'subparagraph':
                return `${section.number}`;
            case 'point':
                return `Point (${section.number})`;
            default:
                return section.title || section.number || section.id;
        }
    }

    /**
     * Render the main content
     */
    function renderContent() {
        if (!elements.contentPanel || !currentPolicy) return;

        const tree = DataLoader.buildSectionTree(currentPolicy);
        const html = buildContentHtml(tree);

        elements.contentPanel.innerHTML = `
            <div class="policy-content">
                ${html}
            </div>
        `;

        // Add click handlers for inline case law links
        elements.contentPanel.querySelectorAll('.inline-case-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                showCaseDetail(link.dataset.caseId);
            });
        });

        // Add click handlers for inline commentary links
        elements.contentPanel.querySelectorAll('.inline-commentary-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                showCommentaryDetail(link.dataset.commentaryId);
            });
        });

        // Render annotations for each section
        renderAllAnnotations();
    }

    /**
     * Build content HTML recursively
     * @param {Array} sections - Section tree
     * @returns {string} HTML string
     */
    function buildContentHtml(sections) {
        return sections.map(section => {
            const children = section.children && section.children.length > 0
                ? buildContentHtml(section.children)
                : '';

            const relatedCases = DataLoader.getCasesForSection(currentCaseLaw, section.id);
            const relatedCommentary = DataLoader.getCommentaryForSection(currentCommentary, section.id);
            const hasRelated = relatedCases.length > 0 || relatedCommentary.length > 0;

            return `
                <section id="${section.id}" class="section section-type-${section.type}" data-section-id="${section.id}">
                    ${renderSectionHeader(section)}
                    ${section.content ? `<div class="section-content">${escapeHtml(section.content)}</div>` : ''}
                    ${hasRelated ? renderInlineRelated(section.id, relatedCases, relatedCommentary) : ''}
                    <div class="section-annotations" data-section-id="${section.id}"></div>
                    ${children ? `<div class="section-children">${children}</div>` : ''}
                </section>
            `;
        }).join('');
    }

    /**
     * Render section header
     * @param {Object} section - Section object
     * @returns {string} HTML string
     */
    function renderSectionHeader(section) {
        switch (section.type) {
            case 'recital':
                return `<h4 class="section-header recital-header">(${section.number})</h4>`;
            case 'chapter':
                return `<h2 class="section-header chapter-header">Chapter ${section.number}${section.title ? `<span class="section-title"> - ${escapeHtml(section.title)}</span>` : ''}</h2>`;
            case 'article':
                return `<h3 class="section-header article-header">Article ${section.number}${section.title ? `<span class="section-title"> - ${escapeHtml(section.title)}</span>` : ''}</h3>`;
            case 'section':
                return `<h2 class="section-header statute-section-header">\u00A7 ${section.number}${section.title ? `<span class="section-title"> ${escapeHtml(section.title)}</span>` : ''}</h2>`;
            case 'subsection':
                return `<h3 class="section-header subsection-header">${section.number}${section.title ? `<span class="section-title"> ${escapeHtml(section.title)}</span>` : ''}</h3>`;
            case 'paragraph':
                return `<span class="section-header paragraph-header">${section.number}${section.title ? ` <strong>${escapeHtml(section.title)}</strong>` : ''}</span>`;
            case 'subparagraph':
                return `<span class="section-header subparagraph-header">${section.number}</span>`;
            case 'point':
                return `<span class="section-header point-header">(${section.number})</span>`;
            default:
                return section.title ? `<h4 class="section-header">${escapeHtml(section.title)}</h4>` : '';
        }
    }

    /**
     * Render inline related items
     * @param {string} sectionId - Section ID
     * @param {Array} cases - Related cases
     * @param {Array} commentary - Related commentary
     * @returns {string} HTML string
     */
    function renderInlineRelated(sectionId, cases, commentary) {
        let html = '<div class="inline-related">';

        if (cases.length > 0) {
            html += `
                <div class="inline-related-group">
                    <span class="inline-related-label">&#9878; Case Law:</span>
                    ${cases.map(c => `<a href="#" class="inline-case-link" data-case-id="${c.id}">${escapeHtml(c.name)}</a>`).join(', ')}
                </div>
            `;
        }

        if (commentary.length > 0) {
            html += `
                <div class="inline-related-group">
                    <span class="inline-related-label">&#128221; Commentary:</span>
                    ${commentary.map(c => `<a href="#" class="inline-commentary-link" data-commentary-id="${c.id}">${escapeHtml(c.author)}</a>`).join(', ')}
                </div>
            `;
        }

        html += '</div>';
        return html;
    }

    /**
     * Render the related panel (case law + commentary)
     */
    function renderRelatedPanel() {
        if (!elements.relatedContent) return;

        const stanceFilter = elements.stanceFilter?.value || 'all';
        const authorTypeFilter = elements.authorTypeFilter?.value || 'all';

        let filteredCommentary = currentCommentary?.items || [];

        if (stanceFilter !== 'all') {
            filteredCommentary = filteredCommentary.filter(c => c.stance === stanceFilter);
        }
        if (authorTypeFilter !== 'all') {
            filteredCommentary = filteredCommentary.filter(c => c.authorType === authorTypeFilter);
        }

        elements.relatedContent.innerHTML = `
            <div class="panel-section">
                <h3>&#9878; Case Law</h3>
                <div class="case-list">
                    ${renderCaseList(currentCaseLaw?.cases || [])}
                </div>
            </div>
            <div class="panel-section">
                <h3>&#128221; Commentary</h3>
                <div class="filters">
                    <select id="stance-filter">
                        <option value="all">All Stances</option>
                        <option value="supportive"${stanceFilter === 'supportive' ? ' selected' : ''}>Supportive</option>
                        <option value="critical"${stanceFilter === 'critical' ? ' selected' : ''}>Critical</option>
                        <option value="neutral"${stanceFilter === 'neutral' ? ' selected' : ''}>Neutral</option>
                        <option value="mixed"${stanceFilter === 'mixed' ? ' selected' : ''}>Mixed</option>
                    </select>
                    <select id="author-type-filter">
                        <option value="all">All Authors</option>
                        <option value="academic"${authorTypeFilter === 'academic' ? ' selected' : ''}>Academic</option>
                        <option value="advocacy"${authorTypeFilter === 'advocacy' ? ' selected' : ''}>Advocacy</option>
                        <option value="industry"${authorTypeFilter === 'industry' ? ' selected' : ''}>Industry</option>
                        <option value="government"${authorTypeFilter === 'government' ? ' selected' : ''}>Government</option>
                        <option value="journalism"${authorTypeFilter === 'journalism' ? ' selected' : ''}>Journalism</option>
                        <option value="legal"${authorTypeFilter === 'legal' ? ' selected' : ''}>Legal</option>
                    </select>
                </div>
                <div class="commentary-list">
                    ${renderCommentaryList(filteredCommentary)}
                </div>
            </div>
        `;

        // Re-cache filter elements and add listeners
        elements.stanceFilter = document.getElementById('stance-filter');
        elements.authorTypeFilter = document.getElementById('author-type-filter');

        if (elements.stanceFilter) {
            elements.stanceFilter.addEventListener('change', renderRelatedPanel);
        }
        if (elements.authorTypeFilter) {
            elements.authorTypeFilter.addEventListener('change', renderRelatedPanel);
        }

        // Add click handlers for cases
        elements.relatedContent.querySelectorAll('.case-card').forEach(card => {
            card.addEventListener('click', () => {
                const caseId = card.dataset.caseId;
                showCaseDetail(caseId);
            });
        });

        // Add click handlers for commentary
        elements.relatedContent.querySelectorAll('.commentary-card').forEach(card => {
            card.addEventListener('click', () => {
                const commentaryId = card.dataset.commentaryId;
                showCommentaryDetail(commentaryId);
            });
        });
    }

    /**
     * Render case law list
     * @param {Array} cases - Cases array
     * @returns {string} HTML string
     */
    function renderCaseList(cases) {
        if (!cases.length) {
            return '<p class="empty-message">No case law available.</p>';
        }

        return cases.map(c => `
            <div class="case-card" data-case-id="${c.id}">
                <div class="case-name">${escapeHtml(c.name)}</div>
                <div class="case-meta">
                    <span class="case-court">${escapeHtml(c.court)}</span>
                    <span class="case-date">${formatDate(c.date)}</span>
                </div>
                <div class="case-relevance">${escapeHtml(c.relevance)}</div>
            </div>
        `).join('');
    }

    /**
     * Render commentary list
     * @param {Array} items - Commentary items
     * @returns {string} HTML string
     */
    function renderCommentaryList(items) {
        if (!items.length) {
            return '<p class="empty-message">No commentary matches your filters.</p>';
        }

        return items.map(item => `
            <div class="commentary-card" data-commentary-id="${item.id}">
                <div class="commentary-title">${escapeHtml(item.title)}</div>
                <div class="commentary-meta">
                    <span class="commentary-author">${escapeHtml(item.author)}</span>
                    <span class="commentary-stance stance-${item.stance}">${item.stance}</span>
                </div>
                <div class="commentary-excerpt">${escapeHtml(item.excerpt.substring(0, 150))}...</div>
            </div>
        `).join('');
    }

    /**
     * Show case detail modal
     * @param {string} caseId - Case ID
     */
    function showCaseDetail(caseId) {
        const caseData = currentCaseLaw.cases.find(c => c.id === caseId);
        if (!caseData) return;

        const linkedSectionNames = caseData.linkedSections
            .map(id => DataLoader.getSectionById(currentPolicy, id))
            .filter(Boolean)
            .map(s => getTocDisplayText(s));

        showModal(`
            <div class="modal-header">
                <h2>${escapeHtml(caseData.name)}</h2>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="detail-meta">
                    <p><strong>Court:</strong> ${escapeHtml(caseData.court)}</p>
                    <p><strong>Date:</strong> ${formatDate(caseData.date)}</p>
                    <p><strong>Citation:</strong> ${escapeHtml(caseData.citation)}</p>
                    <p><strong>Outcome:</strong> ${escapeHtml(caseData.outcome)}</p>
                </div>
                <div class="detail-summary">
                    <h4>Summary</h4>
                    <p>${escapeHtml(caseData.summary)}</p>
                </div>
                <div class="detail-relevance">
                    <h4>Relevance to DMA</h4>
                    <p>${escapeHtml(caseData.relevance)}</p>
                </div>
                <div class="detail-links">
                    <h4>Linked Sections</h4>
                    <ul>
                        ${caseData.linkedSections.map((id, i) => `
                            <li><a href="#${id}" class="section-link" data-section-id="${id}">${linkedSectionNames[i] || id}</a></li>
                        `).join('')}
                    </ul>
                </div>
                <div class="detail-actions">
                    <a href="${caseData.sourceUrl}" target="_blank" class="btn btn-primary">View Full Case</a>
                </div>
            </div>
        `);
    }

    /**
     * Show commentary detail modal
     * @param {string} commentaryId - Commentary ID
     */
    function showCommentaryDetail(commentaryId) {
        const item = currentCommentary.items.find(c => c.id === commentaryId);
        if (!item) return;

        const linkedSectionNames = item.linkedSections
            .map(id => DataLoader.getSectionById(currentPolicy, id))
            .filter(Boolean)
            .map(s => getTocDisplayText(s));

        showModal(`
            <div class="modal-header">
                <h2>${escapeHtml(item.title)}</h2>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="detail-meta">
                    <p><strong>Author:</strong> ${escapeHtml(item.author)} (${item.authorType})</p>
                    <p><strong>Date:</strong> ${formatDate(item.date)}</p>
                    <p><strong>Stance:</strong> <span class="stance-${item.stance}">${item.stance}</span></p>
                </div>
                <div class="detail-excerpt">
                    <h4>Key Excerpt</h4>
                    <blockquote>${escapeHtml(item.excerpt)}</blockquote>
                </div>
                <div class="detail-tags">
                    <h4>Topics</h4>
                    <div class="tag-list">
                        ${item.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
                    </div>
                </div>
                <div class="detail-links">
                    <h4>Linked Sections</h4>
                    <ul>
                        ${item.linkedSections.map((id, i) => `
                            <li><a href="#${id}" class="section-link" data-section-id="${id}">${linkedSectionNames[i] || id}</a></li>
                        `).join('')}
                    </ul>
                </div>
                <div class="detail-actions">
                    <a href="${item.sourceUrl}" target="_blank" class="btn btn-primary">Read Full Article</a>
                </div>
            </div>
        `);
    }

    /**
     * Show modal dialog
     * @param {string} content - Modal content HTML
     */
    function showModal(content) {
        if (!elements.modal) return;

        elements.modal.innerHTML = `<div class="modal-content">${content}</div>`;
        elements.modal.classList.add('active');

        // Add close handler
        const closeBtn = elements.modal.querySelector('.modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', closeModal);
        }

        // Add section link handlers
        elements.modal.querySelectorAll('.section-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                closeModal();
                scrollToSection(link.dataset.sectionId);
            });
        });
    }

    /**
     * Close modal
     */
    function closeModal() {
        if (elements.modal) {
            elements.modal.classList.remove('active');
        }
    }

    /**
     * Handle text selection for annotations
     * @param {Event} e - Mouse event
     */
    function handleTextSelection(e) {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) return;

        const selectedText = selection.toString().trim();
        if (!selectedText) return;

        // Find the section containing the selection
        const section = e.target.closest('.section');
        if (!section) return;

        const sectionId = section.dataset.sectionId;
        const selectionInfo = Annotations.getSelectionInfo(section);

        if (selectionInfo) {
            showAnnotationPopup(sectionId, selectionInfo, e.clientX, e.clientY);
        }
    }

    /**
     * Show annotation creation popup
     * @param {string} sectionId - Section ID
     * @param {Object} selectionInfo - Selection info from Annotations.getSelectionInfo
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     */
    function showAnnotationPopup(sectionId, selectionInfo, x, y) {
        // Remove existing popup
        const existingPopup = document.querySelector('.annotation-popup');
        if (existingPopup) {
            existingPopup.remove();
        }

        const popup = document.createElement('div');
        popup.className = 'annotation-popup';
        popup.style.left = `${x}px`;
        popup.style.top = `${y}px`;
        popup.innerHTML = `
            <button class="annotation-popup-btn" data-action="annotate">Add Note</button>
        `;

        document.body.appendChild(popup);

        popup.querySelector('[data-action="annotate"]').addEventListener('click', () => {
            popup.remove();
            showAnnotationForm(sectionId, selectionInfo);
        });

        // Remove popup on click outside
        const removePopup = (e) => {
            if (!popup.contains(e.target)) {
                popup.remove();
                document.removeEventListener('mousedown', removePopup);
            }
        };
        setTimeout(() => document.addEventListener('mousedown', removePopup), 0);
    }

    /**
     * Show annotation form
     * @param {string} sectionId - Section ID
     * @param {Object} selectionInfo - Selection info
     * @param {Object} [existingAnnotation] - Existing annotation to edit
     */
    function showAnnotationForm(sectionId, selectionInfo, existingAnnotation = null) {
        const isEdit = !!existingAnnotation;
        const tags = existingAnnotation?.tags || [];

        showModal(`
            <div class="modal-header">
                <h2>${isEdit ? 'Edit' : 'Add'} Annotation</h2>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="annotation-form">
                    <div class="form-group">
                        <label>Selected Text:</label>
                        <blockquote class="selected-text">${escapeHtml(selectionInfo.highlightedText)}</blockquote>
                    </div>
                    <div class="form-group">
                        <label for="annotation-content">Your Note:</label>
                        <textarea id="annotation-content" rows="4" placeholder="Add your thoughts...">${existingAnnotation?.content || ''}</textarea>
                    </div>
                    <div class="form-group">
                        <label>Tags:</label>
                        <div class="tag-buttons">
                            ${['question', 'important', 'contradiction', 'todo', 'example'].map(tag => `
                                <button type="button" class="tag-btn${tags.includes(tag) ? ' active' : ''}" data-tag="${tag}">${tag}</button>
                            `).join('')}
                        </div>
                    </div>
                    <div class="form-actions">
                        ${isEdit ? `<button type="button" class="btn btn-danger" id="delete-annotation">Delete</button>` : ''}
                        <button type="button" class="btn btn-secondary" id="cancel-annotation">Cancel</button>
                        <button type="button" class="btn btn-primary" id="save-annotation">Save</button>
                    </div>
                </div>
            </div>
        `);

        // Tag toggle handlers
        elements.modal.querySelectorAll('.tag-btn').forEach(btn => {
            btn.addEventListener('click', () => btn.classList.toggle('active'));
        });

        // Cancel handler
        document.getElementById('cancel-annotation').addEventListener('click', closeModal);

        // Save handler
        document.getElementById('save-annotation').addEventListener('click', () => {
            const content = document.getElementById('annotation-content').value.trim();
            if (!content) {
                alert('Please enter a note.');
                return;
            }

            const selectedTags = Array.from(elements.modal.querySelectorAll('.tag-btn.active'))
                .map(btn => btn.dataset.tag);

            if (isEdit) {
                Annotations.updateAnnotation(currentPolicy.id, existingAnnotation.id, {
                    content,
                    tags: selectedTags
                });
            } else {
                Annotations.createAnnotation(currentPolicy.id, {
                    sectionId,
                    textRange: selectionInfo.textRange,
                    highlightedText: selectionInfo.highlightedText,
                    content,
                    tags: selectedTags
                });
            }

            closeModal();
            renderAnnotationsForSection(sectionId);
        });

        // Delete handler
        if (isEdit) {
            document.getElementById('delete-annotation').addEventListener('click', () => {
                if (confirm('Delete this annotation?')) {
                    Annotations.deleteAnnotation(currentPolicy.id, existingAnnotation.id);
                    closeModal();
                    renderAnnotationsForSection(sectionId);
                }
            });
        }
    }

    /**
     * Render annotations for all sections
     */
    function renderAllAnnotations() {
        if (!currentPolicy) return;

        currentPolicy.sections.forEach(section => {
            renderAnnotationsForSection(section.id);
        });
    }

    /**
     * Render annotations for a section
     * @param {string} sectionId - Section ID
     */
    function renderAnnotationsForSection(sectionId) {
        const container = document.querySelector(`.section-annotations[data-section-id="${sectionId}"]`);
        if (!container) return;

        const annotations = Annotations.getAnnotationsForSection(currentPolicy.id, sectionId);

        if (!annotations.length) {
            container.innerHTML = '';
            return;
        }

        container.innerHTML = annotations.map(a => `
            <div class="annotation" data-annotation-id="${a.id}">
                <div class="annotation-marker" title="View annotation">&#9998;</div>
                <div class="annotation-content">
                    <div class="annotation-quote">"${escapeHtml(a.highlightedText)}"</div>
                    <div class="annotation-note">${escapeHtml(a.content)}</div>
                    ${a.tags.length ? `<div class="annotation-tags">${a.tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>` : ''}
                </div>
            </div>
        `).join('');

        // Add click handlers for editing
        container.querySelectorAll('.annotation').forEach(el => {
            el.addEventListener('click', () => {
                const annotationId = el.dataset.annotationId;
                const annotation = Annotations.getAnnotation(currentPolicy.id, annotationId);
                if (annotation) {
                    showAnnotationForm(sectionId, {
                        highlightedText: annotation.highlightedText,
                        textRange: annotation.textRange
                    }, annotation);
                }
            });
        });
    }

    /**
     * Handle search
     * @param {Event} e - Input event
     */
    function handleSearch(e) {
        const query = e.target.value.trim();

        if (!query) {
            // Clear search highlighting
            document.querySelectorAll('.search-highlight').forEach(el => {
                el.classList.remove('search-highlight');
            });
            return;
        }

        const results = DataLoader.searchPolicy(currentPolicy, query);

        // Clear previous highlights
        document.querySelectorAll('.search-highlight').forEach(el => {
            el.classList.remove('search-highlight');
        });

        // Highlight matching sections
        results.forEach(section => {
            const el = document.getElementById(section.id);
            if (el) {
                el.classList.add('search-highlight');
            }
        });

        // Scroll to first result
        if (results.length > 0) {
            scrollToSection(results[0].id);
        }
    }

    /**
     * Handle hash change for deep linking
     */
    function handleHashChange() {
        const hash = window.location.hash.slice(1);
        if (hash) {
            scrollToSection(hash);
        }
    }

    /**
     * Scroll to a section
     * @param {string} sectionId - Section ID
     */
    function scrollToSection(sectionId) {
        const element = document.getElementById(sectionId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
            window.history.pushState(null, '', `#${sectionId}`);

            // Highlight temporarily
            element.classList.add('section-highlight');
            setTimeout(() => element.classList.remove('section-highlight'), 2000);
        }
    }

    /**
     * Show loading indicator
     */
    function showLoading() {
        document.body.classList.add('loading');
    }

    /**
     * Hide loading indicator
     */
    function hideLoading() {
        document.body.classList.remove('loading');
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    function showError(message) {
        hideLoading();
        if (elements.contentPanel) {
            elements.contentPanel.innerHTML = `
                <div class="error-message">
                    <h2>Error</h2>
                    <p>${escapeHtml(message)}</p>
                    <button onclick="location.reload()">Reload</button>
                </div>
            `;
        }
    }

    /**
     * Escape HTML special characters
     * @param {string} str - String to escape
     * @returns {string} Escaped string
     */
    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /**
     * Format date string
     * @param {string} dateStr - ISO date string
     * @returns {string} Formatted date
     */
    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    /**
     * Debounce function
     * @param {Function} fn - Function to debounce
     * @param {number} delay - Delay in ms
     * @returns {Function} Debounced function
     */
    function debounce(fn, delay) {
        let timeoutId;
        return function(...args) {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    // Public API
    return {
        init,
        loadPolicyData,
        selectPolicy,
        scrollToSection,
        getAvailablePolicies: () => POLICIES
    };
})();

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => App.init());
