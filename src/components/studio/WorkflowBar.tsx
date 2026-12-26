import {
  AlertTriangle,
  Armchair,
  Box,
  FileOutput,
  LayoutGrid,
  Maximize2,
  Paintbrush,
} from 'lucide-react';
import type { AppStep } from '../../types/house';

const WORKFLOW_STEPS: Array<{ id: AppStep; label: string; icon: React.ReactNode }> = [
  { id: 'plot', label: '1. Plot', icon: <Maximize2 size={14} /> },
  { id: 'rooms', label: '2. Rooms', icon: <LayoutGrid size={14} /> },
  { id: 'view3d', label: '3. 3D', icon: <Box size={14} /> },
  { id: 'furnish', label: '4. Furnish', icon: <Armchair size={14} /> },
  { id: 'interior', label: '5. Interior Design', icon: <Paintbrush size={14} /> },
  { id: 'export', label: '6. Review / Export', icon: <FileOutput size={14} /> },
];

interface WorkflowBarProps {
  activeStep: AppStep;
  onSelectStep: (step: AppStep) => void;
}

export function WorkflowBar({ activeStep, onSelectStep }: WorkflowBarProps) {
  return (
    <div className="workflow-bar">
      <nav className="workflow-steps" aria-label="Design workflow">
        {WORKFLOW_STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`workflow-step ${activeStep === s.id ? 'active' : ''}`}
            onClick={() => onSelectStep(s.id)}
          >
            {s.icon}
            <span>{s.label}</span>
          </button>
        ))}
      </nav>

      <div className="disclaimer-pill" role="note">
        <AlertTriangle size={12} />
        <span>Visualisation only — not for construction</span>
      </div>
    </div>
  );
}
