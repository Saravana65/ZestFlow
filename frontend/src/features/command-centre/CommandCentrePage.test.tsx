import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CommandCentrePage } from './CommandCentrePage';

describe('CommandCentrePage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/des/health')) {
          return new Response(
            JSON.stringify({
              api_status: 'ok',
              database_backend: 'postgresql',
              postgres_connected: true,
              websocket_clients: 1,
              redis_enabled: false,
              ml: { selected_eta_algorithm: 'xgboost', model_version: 'zestflow_ml_v1_s42' },
            }),
            { status: 200 },
          );
        }
        if (url.includes('/des/scenarios')) {
          return new Response(
            JSON.stringify({ scenarios: [{ scenario_id: 'weekday_lunch', name: 'Normal Weekday Lunch' }] }),
            { status: 200 },
          );
        }
        if (url.includes('/des/runs')) {
          return new Response(JSON.stringify({ runs: [] }), { status: 200 });
        }
        if (url.includes('/ml/models/comparison')) {
          return new Response(JSON.stringify({ eta_regression: {} }), { status: 200 });
        }
        if (url.includes('/quality/profiles')) {
          return new Response(JSON.stringify({ profiles: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );
  });

  it('renders Fleet Command Centre header and switches tabs', async () => {
    render(<CommandCentrePage />);
    expect(await screen.findByText('ZestFlow 3.0 Fleet Command Centre')).toBeInTheDocument();
    expect(screen.getByText(/SYNTHETIC SIMULATION/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Simulation Lab/i }));
    expect(screen.getByRole('button', { name: /Run & Persist Simulation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Food Quality & Profiles/i }));
    expect(screen.getByText(/food-safety certified/i)).toBeInTheDocument();
  });
});
