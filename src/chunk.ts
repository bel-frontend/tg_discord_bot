// Size-limit chunking, extracted from fileReader.ts so it can be reused without a bot instance.

export interface ParsedContent {
    text: string;
    isFormatted: boolean;
}

export interface ChunkedText {
    telegramChunks: string[];
    discordChunks: string[];
}

export const TELEGRAM_LIMIT = 4096;
export const DISCORD_LIMIT = 2000;

export function chunkText(content: ParsedContent): ChunkedText {
    return {
        telegramChunks: splitTextIntoChunks(
            content.text,
            TELEGRAM_LIMIT,
            content.isFormatted,
        ),
        discordChunks: splitTextIntoChunks(
            content.text,
            DISCORD_LIMIT,
            content.isFormatted,
        ),
    };
}

export function splitTextIntoChunks(
    text: string,
    maxLength: number,
    preserveFormatting: boolean,
): string[] {
    if (text.length <= maxLength) {
        return [text];
    }

    const chunks: string[] = [];
    let currentChunk = '';

    // Split by paragraphs first if we have formatting
    const paragraphs = preserveFormatting
        ? text.split('\n\n')
        : text.split('\n');

    for (const paragraph of paragraphs) {
        const paragraphWithSeparator =
            paragraph + (preserveFormatting ? '\n\n' : '\n');

        if (paragraphWithSeparator.length > maxLength) {
            if (currentChunk) {
                chunks.push(currentChunk.trimEnd());
                currentChunk = '';
            }

            const subChunks = splitLongParagraph(
                paragraph,
                maxLength,
                preserveFormatting,
            );
            chunks.push(...subChunks);
            continue;
        }

        if (currentChunk.length + paragraphWithSeparator.length > maxLength) {
            if (currentChunk) {
                chunks.push(currentChunk.trimEnd());
                currentChunk = '';
            }
        }

        currentChunk += paragraphWithSeparator;
    }

    if (currentChunk) {
        chunks.push(currentChunk.trimEnd());
    }

    return chunks.filter((chunk) => chunk.length > 0);
}

function closestBreak(
    text: string,
    ideal: number,
    minimum: number,
    maximum: number,
    matches: (value: string) => boolean,
    maxDistance = Number.POSITIVE_INFINITY,
): number | undefined {
    const availableDistance = Math.max(ideal - minimum, maximum - ideal);
    const distanceLimit = Math.min(availableDistance, maxDistance);

    for (let distance = 0; distance <= distanceLimit; distance += 1) {
        const before = ideal - distance;
        if (before >= minimum && matches(text[before] ?? '')) {
            return before;
        }
        const after = ideal + distance;
        if (
            distance > 0 &&
            after <= maximum &&
            matches(text[after] ?? '')
        ) {
            return after;
        }
    }

    return undefined;
}

export function splitTextIntoBalancedChunks(
    text: string,
    maxLength: number,
): string[] {
    if (maxLength < 1) {
        throw new RangeError('Chunk length must be greater than zero');
    }

    let remaining = text.trim();
    const chunks: string[] = [];

    while (remaining.length > maxLength) {
        const chunksNeeded = Math.ceil(remaining.length / maxLength);
        const ideal = Math.ceil(remaining.length / chunksNeeded);
        const minimum = Math.max(
            1,
            remaining.length - maxLength * (chunksNeeded - 1),
        );
        const maximum = Math.min(maxLength, remaining.length - 1);
        const nearbyLineBreak = closestBreak(
            remaining,
            ideal,
            minimum,
            maximum,
            (value) => value === '\n',
            Math.max(20, Math.floor(ideal * 0.1)),
        );
        const whitespaceBreak = closestBreak(
            remaining,
            ideal,
            minimum,
            maximum,
            (value) => /\s/.test(value),
        );
        const splitAt = nearbyLineBreak ?? whitespaceBreak ?? ideal;

        chunks.push(remaining.slice(0, splitAt).trimEnd());
        remaining = remaining.slice(splitAt).trimStart();
    }

    if (remaining) chunks.push(remaining);
    return chunks;
}

function splitLongParagraph(
    paragraph: string,
    maxLength: number,
    preserveFormatting: boolean,
): string[] {
    const chunks: string[] = [];

    if (preserveFormatting) {
        const sentences = paragraph.split(/(?<=[.!?])\s+/);
        let currentChunk = '';

        for (const sentence of sentences) {
            const sentenceWithSpace = (currentChunk ? ' ' : '') + sentence;

            if (currentChunk.length + sentenceWithSpace.length > maxLength) {
                if (currentChunk) {
                    chunks.push(currentChunk);
                    currentChunk = sentence;
                } else {
                    const wordChunks = splitLineByWords(sentence, maxLength);
                    chunks.push(...wordChunks);
                }
            } else {
                currentChunk += sentenceWithSpace;
            }
        }

        if (currentChunk) {
            chunks.push(currentChunk);
        }
    } else {
        const wordChunks = splitLineByWords(paragraph, maxLength);
        chunks.push(...wordChunks);
    }

    return chunks;
}

function splitLineByWords(line: string, maxLength: number): string[] {
    const words = line.split(' ');
    const chunks: string[] = [];
    let currentChunk = '';

    for (const word of words) {
        const wordWithSpace = (currentChunk ? ' ' : '') + word;

        if (currentChunk.length + wordWithSpace.length > maxLength) {
            if (currentChunk) {
                chunks.push(currentChunk);
                currentChunk = word;
            } else {
                chunks.push(word.substring(0, maxLength));
                currentChunk = word.substring(maxLength);
            }
        } else {
            currentChunk += wordWithSpace;
        }
    }

    if (currentChunk) {
        chunks.push(currentChunk);
    }

    return chunks;
}
