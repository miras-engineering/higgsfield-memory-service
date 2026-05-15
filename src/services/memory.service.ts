import { nanoid } from 'nanoid';
import { db } from '../db/connection.js';
import type { MemoryCandidate } from './extraction.service.js';

type SaveMemoryInput = MemoryCandidate & {
    userId: string | null;
    sessionId: string;
    sourceTurnId: string;
};

type ExistingMemory = {
    id: string;
    value: string;
};

export function saveMemory(input: SaveMemoryInput): void {
    const now = new Date().toISOString();
    const existing = findExistingActiveMemory(input.userId, input.key);

    if (existing && sameValue(existing.value, input.value)) {
        refreshExistingMemory(existing.id, input.confidence, now);
        return;
    }

    const supersedes = existing?.id ?? null;

    if (existing) {
        deactivateMemory(existing.id, now);
    }

    const memoryId = `mem_${nanoid()}`;

    db.prepare(
        `
            INSERT INTO memories (
                id,
                user_id,
                session_id,
                source_turn_id,
                type,
                topic,
                key,
                value,
                confidence,
                active,
                supersedes,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
        `,
    ).run(
        memoryId,
        input.userId,
        input.sessionId,
        input.sourceTurnId,
        input.type,
        input.topic,
        input.key,
        input.value,
        input.confidence,
        supersedes,
        now,
        now,
    );

    db.prepare(
        `
            INSERT INTO memories_fts (memory_id, user_id, content)
            VALUES (?, ?, ?)
        `,
    ).run(memoryId, input.userId, `${input.topic} ${input.key} ${input.value}`);
}

function findExistingActiveMemory(userId: string | null, key: string): ExistingMemory | undefined {
    if (!userId) {
        return undefined;
    }

    return db
        .prepare(
            `
                SELECT id, value
                FROM memories
                WHERE user_id = ?
                  AND key = ?
                  AND active = 1
                    LIMIT 1
            `,
        )
        .get(userId, key) as ExistingMemory | undefined;
}

function refreshExistingMemory(memoryId: string, confidence: number, updatedAt: string): void {
    db.prepare(
        `
            UPDATE memories
            SET confidence = MAX(confidence, ?),
                updated_at = ?
            WHERE id = ?
        `,
    ).run(confidence, updatedAt, memoryId);
}

function deactivateMemory(memoryId: string, updatedAt: string): void {
    db.prepare(
        `
            UPDATE memories
            SET active = 0,
                updated_at = ?
            WHERE id = ?
        `,
    ).run(updatedAt, memoryId);
}

function sameValue(left: string, right: string): boolean {
    return normalize(left) === normalize(right);
}

function normalize(value: string): string {
    return value.trim().toLowerCase();
}
