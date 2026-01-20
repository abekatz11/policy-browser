/**
 * Annotations Module
 * Handles CRUD operations for user annotations stored in localStorage.
 * Annotations are text-range based (Sefaria-style).
 */

const Annotations = (function() {
    const STORAGE_KEY_PREFIX = 'policy-annotations-';

    /**
     * Generate a UUID for annotation IDs
     * @returns {string} UUID
     */
    function generateId() {
        return 'annot-' + crypto.randomUUID();
    }

    /**
     * Get the storage key for a policy
     * @param {string} policyId - Policy ID
     * @returns {string} Storage key
     */
    function getStorageKey(policyId) {
        return STORAGE_KEY_PREFIX + policyId;
    }

    /**
     * Load all annotations for a policy
     * @param {string} policyId - Policy ID
     * @returns {Object} Annotations data object
     */
    function loadAnnotations(policyId) {
        const key = getStorageKey(policyId);
        const stored = localStorage.getItem(key);

        if (stored) {
            try {
                return JSON.parse(stored);
            } catch (e) {
                console.error('Failed to parse annotations:', e);
                return { policyId, annotations: [] };
            }
        }

        return { policyId, annotations: [] };
    }

    /**
     * Save annotations to localStorage
     * @param {string} policyId - Policy ID
     * @param {Object} data - Annotations data object
     */
    function saveAnnotations(policyId, data) {
        const key = getStorageKey(policyId);
        localStorage.setItem(key, JSON.stringify(data));
    }

    /**
     * Create a new annotation
     * @param {string} policyId - Policy ID
     * @param {Object} annotation - Annotation data (without id, createdAt, updatedAt)
     * @returns {Object} Created annotation with generated fields
     */
    function createAnnotation(policyId, annotation) {
        const data = loadAnnotations(policyId);
        const now = new Date().toISOString();

        const newAnnotation = {
            id: generateId(),
            sectionId: annotation.sectionId,
            textRange: annotation.textRange,
            highlightedText: annotation.highlightedText,
            content: annotation.content,
            createdAt: now,
            updatedAt: now,
            tags: annotation.tags || []
        };

        data.annotations.push(newAnnotation);
        saveAnnotations(policyId, data);

        return newAnnotation;
    }

    /**
     * Get a single annotation by ID
     * @param {string} policyId - Policy ID
     * @param {string} annotationId - Annotation ID
     * @returns {Object|null} Annotation or null if not found
     */
    function getAnnotation(policyId, annotationId) {
        const data = loadAnnotations(policyId);
        return data.annotations.find(a => a.id === annotationId) || null;
    }

    /**
     * Get all annotations for a section
     * @param {string} policyId - Policy ID
     * @param {string} sectionId - Section ID
     * @returns {Array} Annotations for the section
     */
    function getAnnotationsForSection(policyId, sectionId) {
        const data = loadAnnotations(policyId);
        return data.annotations.filter(a => a.sectionId === sectionId);
    }

    /**
     * Get all annotations for a policy
     * @param {string} policyId - Policy ID
     * @returns {Array} All annotations
     */
    function getAllAnnotations(policyId) {
        const data = loadAnnotations(policyId);
        return data.annotations;
    }

    /**
     * Update an annotation
     * @param {string} policyId - Policy ID
     * @param {string} annotationId - Annotation ID
     * @param {Object} updates - Fields to update
     * @returns {Object|null} Updated annotation or null if not found
     */
    function updateAnnotation(policyId, annotationId, updates) {
        const data = loadAnnotations(policyId);
        const index = data.annotations.findIndex(a => a.id === annotationId);

        if (index === -1) {
            return null;
        }

        const annotation = data.annotations[index];
        const updatedAnnotation = {
            ...annotation,
            ...updates,
            id: annotation.id, // Prevent ID change
            createdAt: annotation.createdAt, // Preserve original creation time
            updatedAt: new Date().toISOString()
        };

        data.annotations[index] = updatedAnnotation;
        saveAnnotations(policyId, data);

        return updatedAnnotation;
    }

    /**
     * Delete an annotation
     * @param {string} policyId - Policy ID
     * @param {string} annotationId - Annotation ID
     * @returns {boolean} True if deleted, false if not found
     */
    function deleteAnnotation(policyId, annotationId) {
        const data = loadAnnotations(policyId);
        const initialLength = data.annotations.length;

        data.annotations = data.annotations.filter(a => a.id !== annotationId);

        if (data.annotations.length < initialLength) {
            saveAnnotations(policyId, data);
            return true;
        }

        return false;
    }

    /**
     * Search annotations by content or tags
     * @param {string} policyId - Policy ID
     * @param {string} query - Search query
     * @returns {Array} Matching annotations
     */
    function searchAnnotations(policyId, query) {
        const data = loadAnnotations(policyId);
        const lowerQuery = query.toLowerCase();

        return data.annotations.filter(a => {
            const content = a.content.toLowerCase();
            const highlighted = a.highlightedText.toLowerCase();
            const tags = a.tags.join(' ').toLowerCase();

            return content.includes(lowerQuery) ||
                   highlighted.includes(lowerQuery) ||
                   tags.includes(lowerQuery);
        });
    }

    /**
     * Get annotations by tag
     * @param {string} policyId - Policy ID
     * @param {string} tag - Tag to filter by
     * @returns {Array} Annotations with the tag
     */
    function getAnnotationsByTag(policyId, tag) {
        const data = loadAnnotations(policyId);
        return data.annotations.filter(a => a.tags.includes(tag));
    }

    /**
     * Get all unique tags used in annotations
     * @param {string} policyId - Policy ID
     * @returns {Array} Unique tags
     */
    function getAllTags(policyId) {
        const data = loadAnnotations(policyId);
        const tags = new Set();

        data.annotations.forEach(a => {
            a.tags.forEach(tag => tags.add(tag));
        });

        return Array.from(tags).sort();
    }

    /**
     * Export annotations as JSON
     * @param {string} policyId - Policy ID
     * @returns {string} JSON string
     */
    function exportAnnotations(policyId) {
        const data = loadAnnotations(policyId);
        return JSON.stringify(data, null, 2);
    }

    /**
     * Import annotations from JSON
     * @param {string} policyId - Policy ID
     * @param {string} jsonString - JSON string to import
     * @param {boolean} merge - If true, merge with existing; if false, replace
     * @returns {number} Number of annotations imported
     */
    function importAnnotations(policyId, jsonString, merge = true) {
        try {
            const imported = JSON.parse(jsonString);

            if (!imported.annotations || !Array.isArray(imported.annotations)) {
                throw new Error('Invalid annotations format');
            }

            if (merge) {
                const existing = loadAnnotations(policyId);
                const existingIds = new Set(existing.annotations.map(a => a.id));

                // Add only new annotations
                imported.annotations.forEach(a => {
                    if (!existingIds.has(a.id)) {
                        existing.annotations.push(a);
                    }
                });

                saveAnnotations(policyId, existing);
                return imported.annotations.filter(a => !existingIds.has(a.id)).length;
            } else {
                saveAnnotations(policyId, { policyId, annotations: imported.annotations });
                return imported.annotations.length;
            }
        } catch (e) {
            console.error('Failed to import annotations:', e);
            throw e;
        }
    }

    /**
     * Delete all annotations for a policy
     * @param {string} policyId - Policy ID
     */
    function clearAnnotations(policyId) {
        const key = getStorageKey(policyId);
        localStorage.removeItem(key);
    }

    /**
     * Get text selection info for creating an annotation
     * @param {Element} sectionElement - The section container element
     * @returns {Object|null} Selection info or null if no valid selection
     */
    function getSelectionInfo(sectionElement) {
        const selection = window.getSelection();

        if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
            return null;
        }

        const range = selection.getRangeAt(0);
        const selectedText = selection.toString().trim();

        if (!selectedText) {
            return null;
        }

        // Find the content element within the section
        const contentElement = sectionElement.querySelector('.section-content');
        if (!contentElement || !contentElement.contains(range.commonAncestorContainer)) {
            return null;
        }

        // Calculate text offset within the content
        const fullText = contentElement.textContent;
        const preSelectionRange = document.createRange();
        preSelectionRange.selectNodeContents(contentElement);
        preSelectionRange.setEnd(range.startContainer, range.startOffset);
        const start = preSelectionRange.toString().length;
        const end = start + selectedText.length;

        return {
            highlightedText: selectedText,
            textRange: { start, end }
        };
    }

    // Public API
    return {
        createAnnotation,
        getAnnotation,
        getAnnotationsForSection,
        getAllAnnotations,
        updateAnnotation,
        deleteAnnotation,
        searchAnnotations,
        getAnnotationsByTag,
        getAllTags,
        exportAnnotations,
        importAnnotations,
        clearAnnotations,
        getSelectionInfo
    };
})();
