import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { apiClient } from '../services/apiClient.js';

vi.mock('../services/apiClient.js', () => ({
  ApiError: class ApiError extends Error {},
  apiClient: {
    getHealth: vi.fn(),
    getAnalytics: vi.fn(),
    getSigns: vi.fn(),
    getSessions: vi.fn(),
    getModelInfo: vi.fn(),
    createSession: vi.fn(),
    deleteSession: vi.fn(),
    predictImage: vi.fn(),
  },
}));

describe('SignBridge AI navigation across all 10 pages', () => {
  beforeEach(() => {
    apiClient.getHealth.mockResolvedValue({ status: 'healthy' });
    apiClient.getAnalytics.mockResolvedValue({
      total_sessions: 0,
      total_attempts: 0,
      confirmed_predictions: 0,
      uncertain_predictions: 0,
      most_frequent_letters: [],
      daily_activity: [],
      avg_model_confidence: null,
      avg_stability_score: null,
      recent_sessions: [],
    });
    apiClient.getSigns.mockResolvedValue({
      items: [],
      total: 0,
      dataset_source: 'https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset',
      license: 'Apache-2.0',
    });
    apiClient.getSessions.mockResolvedValue({ items: [], total: 0 });
    apiClient.getModelInfo.mockResolvedValue({
      model_name: 'SignBridgeCNN',
      model_version: '1.0.0',
      dataset_source: 'https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset',
      dataset_license: 'Apache-2.0',
      num_classes: 26,
      parameter_count: 115000,
      onnx_file_size_bytes: 460000,
      avg_inference_ms_per_image: 2.1,
      memory_rss_mb: 95.0,
      evaluation: null,
    });
  });

  const routes = [
    ['/', /Sign Beyond Words/i],
    ['/dashboard', /Dashboard/i],
    ['/studio', /Live Recognition Studio/i],
    ['/upload', /Image Recognition/i],
    ['/text-builder', /Text Builder/i],
    ['/learning', /ISL Learning Centre/i],
    ['/history', /Recognition History/i],
    ['/analytics', /Analytics/i],
    ['/settings', /Settings/i],
    ['/about', /About the SignBridge AI Model/i],
  ];

  it.each(routes)('renders route %s cleanly', async (path, regex) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(regex).length).toBeGreaterThan(0);
    });
  });
});
