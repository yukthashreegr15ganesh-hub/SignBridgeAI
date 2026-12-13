import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SettingsProvider } from '../hooks/useSettings.jsx';
import { TextBuilderProvider } from '../hooks/useTextBuilder.jsx';
import TextBuilderPage from '../pages/TextBuilderPage.jsx';

describe('TextBuilderPage', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    window.speechSynthesis = {
      speak: vi.fn(),
      cancel: vi.fn(),
    };
    globalThis.SpeechSynthesisUtterance = vi.fn().mockImplementation((t) => ({ text: t }));
  });

  it('adds letters, space, removes last character, clears, copies, and triggers speech', async () => {
    render(
      <SettingsProvider>
        <TextBuilderProvider>
          <TextBuilderPage />
        </TextBuilderProvider>
      </SettingsProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'H' }));
    fireEvent.click(screen.getByRole('button', { name: 'I' }));
    fireEvent.click(screen.getByRole('button', { name: /Add Space/i }));
    fireEvent.click(screen.getByRole('button', { name: 'A' }));

    const area = screen.getByLabelText(/Generated Text/i);
    expect(area).toHaveValue('HI A');

    fireEvent.click(screen.getByRole('button', { name: /Remove Last/i }));
    expect(area).toHaveValue('HI ');

    fireEvent.click(screen.getByRole('button', { name: /Speak Aloud/i }));
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Copy Text/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('HI ');

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(area).toHaveValue('');
  });
});
