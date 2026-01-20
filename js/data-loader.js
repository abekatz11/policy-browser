/**
 * Data Loader Module
 * Handles async loading of policy, case law, and commentary JSON files
 * with caching and error handling.
 */

const DataLoader = (function() {
    // Cache for loaded data
    const cache = {
        policies: new Map(),
        caselaw: new Map(),
        commentary: new Map()
    };

    // Base path for data files
    const DATA_PATH = 'data/policies';

    /**
     * Fetch JSON with error handling
     * @param {string} url - URL to fetch
     * @returns {Promise<Object>} Parsed JSON data
     */
    async function fetchJSON(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Failed to load ${url}:`, error);
            throw error;
        }
    }

    /**
     * Load a policy document
     * @param {string} policyId - Policy folder name (e.g., 'eu-dma')
     * @returns {Promise<Object>} Policy data
     */
    async function loadPolicy(policyId) {
        if (cache.policies.has(policyId)) {
            return cache.policies.get(policyId);
        }

        const url = `${DATA_PATH}/${policyId}/policy.json`;
        const data = await fetchJSON(url);
        cache.policies.set(policyId, data);
        return data;
    }

    /**
     * Load case law for a policy
     * @param {string} policyId - Policy folder name
     * @returns {Promise<Object>} Case law data
     */
    async function loadCaseLaw(policyId) {
        if (cache.caselaw.has(policyId)) {
            return cache.caselaw.get(policyId);
        }

        const url = `${DATA_PATH}/${policyId}/caselaw.json`;
        const data = await fetchJSON(url);
        cache.caselaw.set(policyId, data);
        return data;
    }

    /**
     * Load commentary for a policy
     * @param {string} policyId - Policy folder name
     * @returns {Promise<Object>} Commentary data
     */
    async function loadCommentary(policyId) {
        if (cache.commentary.has(policyId)) {
            return cache.commentary.get(policyId);
        }

        const url = `${DATA_PATH}/${policyId}/commentary.json`;
        const data = await fetchJSON(url);
        cache.commentary.set(policyId, data);
        return data;
    }

    /**
     * Load all data for a policy
     * @param {string} policyId - Policy folder name
     * @returns {Promise<Object>} Object with policy, caselaw, and commentary
     */
    async function loadAll(policyId) {
        const [policy, caselaw, commentary] = await Promise.all([
            loadPolicy(policyId),
            loadCaseLaw(policyId),
            loadCommentary(policyId)
        ]);

        return { policy, caselaw, commentary };
    }

    /**
     * Get a section by ID from policy data
     * @param {Object} policy - Policy data object
     * @param {string} sectionId - Section ID to find
     * @returns {Object|null} Section object or null
     */
    function getSectionById(policy, sectionId) {
        return policy.sections.find(s => s.id === sectionId) || null;
    }

    /**
     * Get all children of a section
     * @param {Object} policy - Policy data object
     * @param {string} parentId - Parent section ID
     * @returns {Array} Array of child sections
     */
    function getChildSections(policy, parentId) {
        return policy.sections.filter(s => s.parentId === parentId);
    }

    /**
     * Get top-level sections (no parent)
     * @param {Object} policy - Policy data object
     * @returns {Array} Array of top-level sections
     */
    function getTopLevelSections(policy) {
        return policy.sections.filter(s => s.parentId === null);
    }

    /**
     * Get sections by type
     * @param {Object} policy - Policy data object
     * @param {string} type - Section type (recital, chapter, article, etc.)
     * @returns {Array} Array of sections of that type
     */
    function getSectionsByType(policy, type) {
        return policy.sections.filter(s => s.type === type);
    }

    /**
     * Get case law linked to a section
     * @param {Object} caselawData - Case law data object
     * @param {string} sectionId - Section ID
     * @returns {Array} Array of related cases
     */
    function getCasesForSection(caselawData, sectionId) {
        return caselawData.cases.filter(c =>
            c.linkedSections.includes(sectionId)
        );
    }

    /**
     * Get commentary linked to a section
     * @param {Object} commentaryData - Commentary data object
     * @param {string} sectionId - Section ID
     * @returns {Array} Array of related commentary items
     */
    function getCommentaryForSection(commentaryData, sectionId) {
        return commentaryData.items.filter(item =>
            item.linkedSections.includes(sectionId)
        );
    }

    /**
     * Filter commentary by stance
     * @param {Object} commentaryData - Commentary data object
     * @param {string} stance - Stance to filter by
     * @returns {Array} Filtered commentary items
     */
    function filterCommentaryByStance(commentaryData, stance) {
        return commentaryData.items.filter(item => item.stance === stance);
    }

    /**
     * Filter commentary by author type
     * @param {Object} commentaryData - Commentary data object
     * @param {string} authorType - Author type to filter by
     * @returns {Array} Filtered commentary items
     */
    function filterCommentaryByAuthorType(commentaryData, authorType) {
        return commentaryData.items.filter(item => item.authorType === authorType);
    }

    /**
     * Build a hierarchical tree from flat sections
     * @param {Object} policy - Policy data object
     * @returns {Array} Nested tree structure
     */
    function buildSectionTree(policy) {
        const topLevel = getTopLevelSections(policy);

        function addChildren(section) {
            const children = getChildSections(policy, section.id);
            return {
                ...section,
                children: children.map(addChildren)
            };
        }

        return topLevel.map(addChildren);
    }

    /**
     * Search policy content
     * @param {Object} policy - Policy data object
     * @param {string} query - Search query
     * @returns {Array} Matching sections
     */
    function searchPolicy(policy, query) {
        const lowerQuery = query.toLowerCase();
        return policy.sections.filter(section => {
            const content = section.content || '';
            const title = section.title || '';
            return content.toLowerCase().includes(lowerQuery) ||
                   title.toLowerCase().includes(lowerQuery);
        });
    }

    /**
     * Clear cache for a specific policy or all
     * @param {string} [policyId] - Policy ID to clear, or all if omitted
     */
    function clearCache(policyId) {
        if (policyId) {
            cache.policies.delete(policyId);
            cache.caselaw.delete(policyId);
            cache.commentary.delete(policyId);
        } else {
            cache.policies.clear();
            cache.caselaw.clear();
            cache.commentary.clear();
        }
    }

    // Public API
    return {
        loadPolicy,
        loadCaseLaw,
        loadCommentary,
        loadAll,
        getSectionById,
        getChildSections,
        getTopLevelSections,
        getSectionsByType,
        getCasesForSection,
        getCommentaryForSection,
        filterCommentaryByStance,
        filterCommentaryByAuthorType,
        buildSectionTree,
        searchPolicy,
        clearCache
    };
})();
