// AI Classification Service using Puter.js
// Sends OCR text to LLM for intelligent content classification

const CATEGORIES = {
    'buy-later': { icon: '🛒', label: 'Buy Later', color: '#f59e0b' },
    'todo': { icon: '📋', label: 'To-Do', color: '#3b82f6' },
    'idea': { icon: '💡', label: 'Idea', color: '#8b5cf6' },
    'read-later': { icon: '📖', label: 'Read Later', color: '#10b981' },
    'inspiration': { icon: '🎨', label: 'Inspiration', color: '#ec4899' },
    'code': { icon: '💻', label: 'Code', color: '#06b6d4' },
    'ephemeral': { icon: '🗑️', label: 'Ephemeral', color: '#6b7280' },
};

const CLASSIFICATION_PROMPT = `You are Cortex, an AI that classifies screenshot content. Analyze the following text extracted from a screenshot and respond with ONLY a valid JSON object (no markdown, no code fences).

The JSON must have these fields:
- "category": one of: "buy-later", "todo", "idea", "read-later", "inspiration", "code", "ephemeral"
- "title": a concise, descriptive title (max 60 chars)
- "summary": a brief 1-sentence summary of the content
- "priority": one of: "low", "medium", "high", "critical"
- "reminderHours": suggested hours until first reminder (number)

Category definitions:
- "buy-later": Products, prices, shopping items, deals, wishlists
- "todo": Tasks, action items, appointments, deadlines, checklists
- "idea": Creative thoughts, brainstorms, concepts, proposals
- "read-later": Articles, documentation, long-form content, tutorials
- "inspiration": Design references, aesthetic content, mood boards, visual ideas
- "code": Code snippets, terminal output, error messages, technical configs
- "ephemeral": Temporary references, one-time info, confirmations, OTPs

Context: Captured at CURRENT_TIME.

OCR Text:
"""
TEXT_CONTENT
"""

Respond with ONLY the JSON object:`;

async function classifyWithAI(ocrText) {
    if (!ocrText || ocrText.trim().length < 3) {
        return getFallbackClassification(ocrText);
    }

    try {
        // Check if Puter.js is available
        if (typeof puter === 'undefined' || !puter.ai) {
            console.warn('Puter.js not available, using fallback classifier');
            return getFallbackClassification(ocrText);
        }

        const prompt = CLASSIFICATION_PROMPT
            .replace('CURRENT_TIME', new Date().toLocaleString())
            .replace('TEXT_CONTENT', ocrText.substring(0, 1500)); // Limit text length

        const response = await puter.ai.chat(prompt, { model: 'claude-3-5-sonnet' });

        let resultText = response;
        if (typeof response === 'object' && response.message) {
            resultText = response.message.content || response.message;
        }
        if (typeof resultText === 'object' && resultText.content) {
            resultText = resultText.content;
        }

        // Extract JSON from response
        const jsonStr = String(resultText).replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const result = JSON.parse(jsonStr);

        // Validate category
        if (!CATEGORIES[result.category]) {
            result.category = 'idea';
        }

        return {
            category: result.category,
            title: result.title || 'Untitled Capture',
            summary: result.summary || '',
            priority: ['low', 'medium', 'high', 'critical'].includes(result.priority) ? result.priority : 'medium',
            reminderHours: typeof result.reminderHours === 'number' ? result.reminderHours : 48,
            aiClassified: true,
        };
    } catch (err) {
        console.error('AI classification failed:', err);
        return getFallbackClassification(ocrText);
    }
}

function getFallbackClassification(text) {
    if (!text) {
        return {
            category: 'ephemeral',
            title: 'Quick Capture',
            summary: 'Screenshot captured',
            priority: 'low',
            reminderHours: 24,
            aiClassified: false,
        };
    }

    const lower = text.toLowerCase();

    // Rule-based keyword matching
    const rules = [
        { category: 'code', keywords: ['function', 'const ', 'let ', 'var ', 'import ', 'class ', 'def ', 'return ', 'console.', 'error:', 'exception', 'stack trace', 'npm ', 'git ', 'sudo ', '#!/', '=>', '});', 'null', 'undefined', 'syntax'] },
        { category: 'buy-later', keywords: ['$', '€', '£', 'price', 'buy', 'cart', 'add to', 'shop', 'order', 'deal', 'discount', 'sale', 'amazon', 'ebay', 'walmart', 'shipping', 'checkout', 'payment'] },
        { category: 'todo', keywords: ['todo', 'to-do', 'task', 'deadline', 'due date', 'reminder', 'meeting', 'appointment', 'schedule', 'assign', 'action item', 'checklist', 'done', 'pending', 'urgent'] },
        { category: 'read-later', keywords: ['article', 'blog', 'tutorial', 'documentation', 'guide', 'learn', 'read more', 'chapter', 'published', 'author', 'medium.com', 'wikipedia'] },
        { category: 'inspiration', keywords: ['design', 'dribbble', 'behance', 'pinterest', 'figma', 'sketch', 'prototype', 'layout', 'aesthetic', 'color palette', 'typography', 'ui design', 'ux'] },
        { category: 'idea', keywords: ['idea', 'concept', 'brainstorm', 'what if', 'could we', 'proposal', 'suggestion', 'strategy', 'plan'] },
    ];

    for (const rule of rules) {
        const matchCount = rule.keywords.filter(k => lower.includes(k)).length;
        if (matchCount >= 2) {
            return {
                category: rule.category,
                title: text.substring(0, 60).replace(/\n/g, ' ').trim(),
                summary: text.substring(0, 120).replace(/\n/g, ' ').trim(),
                priority: 'medium',
                reminderHours: 48,
                aiClassified: false,
            };
        }
    }

    return {
        category: 'idea',
        title: text.substring(0, 60).replace(/\n/g, ' ').trim() || 'Untitled Capture',
        summary: text.substring(0, 120).replace(/\n/g, ' ').trim(),
        priority: 'medium',
        reminderHours: 48,
        aiClassified: false,
    };
}

export { classifyWithAI, getFallbackClassification, CATEGORIES };
