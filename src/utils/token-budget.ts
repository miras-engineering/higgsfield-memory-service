export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

export function fitToBudget(lines: string[], maxTokens: number): string {
    const result: string[] = [];
    let usedTokens = 0;

    for (const line of lines) {
        const tokens = estimateTokens(line);

        if (usedTokens + tokens > maxTokens) {
            break;
        }

        result.push(line);
        usedTokens += tokens;
    }

    return result.join('\n');
}
