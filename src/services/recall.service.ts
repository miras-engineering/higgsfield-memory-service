import { db } from '../db/connection.js';
import { fitToBudget } from '../utils/token-budget.js';

type RecallInput = {
    userId: string;
    query: string;
    maxTokens: number;
};

type MemoryRow = {
    id: string;
    source_turn_id: string;
    key: string;
    value: string;
    confidence: number;
    updated_at: string;
};

export function recall(input: RecallInput) {
    const rows = db
        .prepare(
            `
            SELECT
                id,
                source_turn_id,
                key,
                value,
                confidence,
                updated_at
            FROM memories
            WHERE user_id = ?
              AND active = 1
            ORDER BY updated_at DESC
            LIMIT 50
            `,
        )
        .all(input.userId) as MemoryRow[];

    const ranked = rows
        .map((row) => ({
            ...row,
            score: calculateScore(row, input.query),
        }))
        .sort((left, right) => right.score - left.score);

    const contextLines = ranked.map((row) => {
        return `- ${humanizeKey(row.key)}: ${row.value}`;
    });

    const context = fitToBudget(
        contextLines.length > 0 ? ['## Known facts about this user', ...contextLines] : [],
        input.maxTokens,
    );

    return {
        context,
        citations: ranked.slice(0, 5).map((row) => ({
            turn_id: row.source_turn_id,
            score: row.score,
            snippet: `${humanizeKey(row.key)}: ${row.value}`,
        })),
    };
}

function calculateScore(memory: MemoryRow, query: string): number {
    const normalizedQuery = query.toLowerCase();
    const normalizedKey = memory.key.toLowerCase();
    const normalizedValue = memory.value.toLowerCase();

    let score = memory.confidence;

    if (normalizedQuery.includes('live') && normalizedKey.includes('location')) {
        score += 0.5;
    }

    if (normalizedQuery.includes('where') && normalizedKey.includes('location')) {
        score += 0.3;
    }

    if (normalizedQuery.includes('work') && normalizedKey.includes('employment')) {
        score += 0.5;
    }

    if (normalizedQuery.includes('company') && normalizedKey.includes('employment')) {
        score += 0.3;
    }

    if (normalizedQuery.includes('dog') && normalizedKey.includes('pet')) {
        score += 0.4;
    }

    if (normalizedQuery.includes('prefer') && normalizedKey.includes('preference')) {
        score += 0.4;
    }

    if (normalizedQuery.includes(normalizedValue)) {
        score += 0.2;
    }

    return Number(score.toFixed(2));
}

function humanizeKey(key: string): string {
    const labels: Record<string, string> = {
        'location.current_city': 'Current city',
        'location.previous_city': 'Previous city',
        'employment.current_company': 'Current company',
        'pet.dog.name': 'Dog name',
        'preference.answer_style': 'Answer style preference',
        'opinion.typescript': 'Opinion about TypeScript',
    };

    return labels[key] ?? key;
}
