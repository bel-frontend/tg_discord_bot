import { TELEGRAM_LIMIT } from '../../chunk';

const CAPTION_LIMIT = 1024;
const HTML_TOKEN =
    /<(?:[^>"']|"[^"]*"|'[^']*')+>|&(?:#\d+|#x[\da-f]+|[a-z]+);|[^]/giu;

function textWidth(token: string): number {
    if (!token.startsWith('&') || !token.endsWith(';')) return token.length;
    const numeric = /^&#(?:x([\da-f]+)|(\d+));$/i.exec(token);
    if (!numeric) return 1;
    const codePoint = numeric[1]
        ? Number.parseInt(numeric[1], 16)
        : Number(numeric[2]);
    return codePoint > 0xffff ? 2 : 1;
}

/** Split rendered text while keeping each Telegram HTML fragment standalone. */
export function splitTelegramMediaText(html: string): string[] {
    const chunks: string[] = [];
    const tags: Array<{ name: string; opening: string }> = [];
    let chunk = '';
    let length = 0;
    let limit = CAPTION_LIMIT;

    for (const [token] of html.matchAll(HTML_TOKEN)) {
        const tag = /^<(\/?)([a-z][\w-]*)\b/i.exec(token);
        if (tag) {
            if (tag[1]) tags.pop();
            else tags.push({ name: tag[2], opening: token });
            chunk += token;
            continue;
        }

        const width = textWidth(token);
        if (length + width > limit) {
            const closing = tags.map(({ name }) => `</${name}>`).reverse();
            chunks.push(chunk + closing.join(''));
            chunk = tags.map(({ opening }) => opening).join('');
            length = 0;
            limit = TELEGRAM_LIMIT;
        }
        chunk += token;
        length += width;
    }

    if (length) chunks.push(chunk);
    return chunks;
}
