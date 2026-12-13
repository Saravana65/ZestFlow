import { useEffect } from 'react';
import { simulationSocket } from '../services/simulationSocket';

export function useSimulationConnection(): void {
  useEffect(() => {
    simulationSocket.connect();
    return () => {
      simulationSocket.disconnect();
    };
  }, []);
}
