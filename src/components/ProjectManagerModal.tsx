import { useEffect, useRef, useState } from 'react';
import { Camera, Copy, Download, FilePlus, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';
import type { HouseProject } from '../types/house';
import { export2DPlanPDF, exportCanvasPNG, exportProjectJSON } from '../utils/exportProject';
import { deleteProjectFromDB, listProjectsFromDB, saveProjectToDB } from '../utils/storage';

interface ProjectManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProjectManagerModal({ open, onClose }: ProjectManagerModalProps) {
  const { project, loadProject, createNewProject } = useHouseStore();
  const [savedList, setSavedList] = useState<HouseProject[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    await saveProjectToDB(project);
    const list = await listProjectsFromDB();
    setSavedList(list);
  };

  useEffect(() => {
    if (open) {
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleDuplicate = async (p: HouseProject) => {
    const now = Date.now();
    const copy: HouseProject = {
      ...JSON.parse(JSON.stringify(p)),
      id: `proj-${now}`,
      name: `${p.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveProjectToDB(copy);
    loadProject(copy);
    await refresh();
  };

  const handleDelete = async (id: string) => {
    await deleteProjectFromDB(id);
    await refresh();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as HouseProject;
        if (parsed && parsed.plot && Array.isArray(parsed.floors)) {
          parsed.id = parsed.id || `proj-${Date.now()}`;
          parsed.updatedAt = Date.now();
          await saveProjectToDB(parsed);
          loadProject(parsed);
          await refresh();
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };

  const getActiveCanvas = () => document.querySelector('.studio-viewport canvas') as HTMLCanvasElement | null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="label-row">
          <h2 className="card-title">
            <FolderOpen size={18} /> Projects & Export
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Export Actions */}
        <section className="card">
          <h3 className="card-title">Export Current View & Project</h3>
          <div className="btn-row wrap">
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => exportProjectJSON(project)}
            >
              <Download size={14} /> JSON
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Import JSON
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() =>
                exportCanvasPNG(
                  getActiveCanvas(),
                  `${project.name.replace(/\s+/g, '_')}_view.png`
                )
              }
            >
              <Camera size={14} /> Snapshot PNG
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => export2DPlanPDF(getActiveCanvas(), project)}
            >
              <Download size={14} /> Plan PDF
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportJSON}
          />
        </section>

        {/* Saved Projects */}
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Saved Projects (IndexedDB)</h3>
            <button
              type="button"
              className="btn-primary icon-text-btn"
              onClick={async () => {
                createNewProject();
                onClose();
              }}
            >
              <FilePlus size={14} /> New Project
            </button>
          </div>

          <div className="room-list" style={{ maxHeight: '240px', overflowY: 'auto' }}>
            {savedList.map((p) => (
              <div
                key={p.id}
                className={`room-list-item ${p.id === project.id ? 'active' : ''}`}
              >
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'inherit',
                    textAlign: 'left',
                    flex: 1,
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    loadProject(p);
                    onClose();
                  }}
                >
                  <div className="room-item-name">{p.name}</div>
                  <div className="room-item-area">
                    {p.floors.length} floor(s) • {new Date(p.updatedAt).toLocaleString()}
                  </div>
                </button>
                <div className="btn-row">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void handleDuplicate(p)}
                    title="Duplicate project"
                  >
                    <Copy size={13} />
                  </button>
                  {savedList.length > 1 && (
                    <button
                      type="button"
                      className="danger-icon-btn"
                      onClick={() => void handleDelete(p.id)}
                      title="Delete project"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
