import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettingsProvider } from '../hooks/useSettings.jsx';
import { TextBuilderProvider } from '../hooks/useTextBuilder.jsx';
import ImageRecognitionPage from '../pages/ImageRecognitionPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import { apiClient } from '../services/apiClient.js';

vi.mock('../services/apiClient.js', () => ({
  ApiError: class ApiError extends Error {},
  apiClient: {
    getAnalytics: vi.fn(),
    predictImage: vi.fn(),
  },
}));

describe('ImageRecognitionPage and Dashboard error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid image file formats cleanly', () => {
    render(
      <MemoryRouter>
        <SettingsProvider>
          <TextBuilderProvider>
            <ImageRecognitionPage />
          </TextBuilderProvider>
        </SettingsProvider>
      </MemoryRouter>
    );

    const input = document.querySelector('input[type="file"]');
    const badFile = new File(['text'], 'readme.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid file format/i);
  });

  it('displays error and retry button when dashboard analytics fail', async () => {
    apiClient.getAnalytics.mockRejectedValueOnce(new Error('API unreachable'));

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('API unreachable');
      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });
  });
});
