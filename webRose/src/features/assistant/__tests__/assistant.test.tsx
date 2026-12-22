import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AssistantPage, getBriefing, InsightDigest } from '..';

describe('assistant', () => {
  it('renders nothing in the digest without insights', () => {
    const { container } = render(<InsightDigest insights={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders the briefing with suggestions from the api', async () => {
    const briefing = await getBriefing();
    render(<AssistantPage briefing={briefing} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Asistente de obra' })).toBeDefined();
    expect(screen.getByText(`${briefing.delayPatterns.length} patrones`)).toBeDefined();
    for (const suggestion of briefing.promptSuggestions) {
      expect(screen.getByRole('button', { name: suggestion })).toBeDefined();
    }
  });
});
