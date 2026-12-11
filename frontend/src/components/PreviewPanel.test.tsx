import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PreviewPanel } from './PreviewPanel';

vi.mock('../api', () => ({
    fetchPreview: async () => ({
        telegram: '<a href="https://example.com/"><strong>Example</strong></a>',
    }),
}));

it('opens a preview link separately and cancels in-app navigation', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
        render(
            <PreviewPanel
                markdown="[Example](https://example.com/)"
                platforms={[{ id: 'telegram', name: 'Telegram' }]}
            />,
        );

        const label = await screen.findByText('Example');
        expect(fireEvent.click(label)).toBe(false);
        expect(open).toHaveBeenCalledWith(
            'https://example.com/',
            '_blank',
            'noopener,noreferrer',
        );
    } finally {
        open.mockRestore();
    }
});
