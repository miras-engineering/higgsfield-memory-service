export type MemoryCandidate = {
    type: 'fact' | 'preference' | 'opinion' | 'event';
    topic: string;
    key: string;
    value: string;
    confidence: number;
};

export function extractMemories(text: string): MemoryCandidate[] {
    const memories: MemoryCandidate[] = [];

    const normalizedText = text.trim();

    addCompanyMemory(normalizedText, memories);
    addLocationMemory(normalizedText, memories);
    addDogMemory(normalizedText, memories);
    addAnswerPreferenceMemory(normalizedText, memories);
    addTypeScriptOpinionMemory(normalizedText, memories);

    return memories;
}

function addCompanyMemory(text: string, memories: MemoryCandidate[]): void {
    const company = matchValue(text, [
        /I work at ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
        /I currently work at ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
        /I joined ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
        /I just joined ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
        /I started at ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
        /I just started at ([A-Za-z0-9 .&-]+?)(?:[.!?,]|$)/i,
    ]);

    if (!company) {
        return;
    }

    memories.push({
        type: 'fact',
        topic: 'employment',
        key: 'employment.current_company',
        value: company,
        confidence: 0.9,
    });
}

function addLocationMemory(text: string, memories: MemoryCandidate[]): void {
    const match = text.match(
        /moved to ([A-Za-z .-]+?)(?: from ([A-Za-z .-]+?))?(?: last| recently|[.!?,]|$)/i,
    );

    if (!match?.[1]) {
        return;
    }

    memories.push({
        type: 'fact',
        topic: 'location',
        key: 'location.current_city',
        value: cleanValue(match[1]),
        confidence: 0.9,
    });

    if (match[2]) {
        memories.push({
            type: 'fact',
            topic: 'location',
            key: 'location.previous_city',
            value: cleanValue(match[2]),
            confidence: 0.8,
        });
    }
}

function addDogMemory(text: string, memories: MemoryCandidate[]): void {
    const dogName = matchValue(text, [
        /My dog is named ([A-Za-z][A-Za-z-]*)(?:[.!?,]|$)/i,
        /My dog's name is ([A-Za-z][A-Za-z-]*)(?:[.!?,]|$)/i,
    ]);

    if (!dogName) {
        return;
    }

    memories.push({
        type: 'fact',
        topic: 'pet',
        key: 'pet.dog.name',
        value: dogName,
        confidence: 0.95,
    });
}

function addAnswerPreferenceMemory(text: string, memories: MemoryCandidate[]): void {
    if (!/prefer concise answers|prefer short answers|like concise answers/i.test(text)) {
        return;
    }

    memories.push({
        type: 'preference',
        topic: 'communication',
        key: 'preference.answer_style',
        value: 'concise',
        confidence: 0.9,
    });
}

function addTypeScriptOpinionMemory(text: string, memories: MemoryCandidate[]): void {
    if (!/love typescript|like typescript/i.test(text)) {
        return;
    }

    memories.push({
        type: 'opinion',
        topic: 'technology',
        key: 'opinion.typescript',
        value: 'positive',
        confidence: 0.8,
    });
}

function matchValue(text: string, patterns: RegExp[]): string | null {
    for (const pattern of patterns) {
        const match = text.match(pattern);

        if (match?.[1]) {
            return cleanValue(match[1]);
        }
    }

    return null;
}

function cleanValue(value: string): string {
    return value.trim().replace(/[.!?,]$/, '');
}
