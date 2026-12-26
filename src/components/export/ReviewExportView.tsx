import { Download, FileText, FolderOpen } from 'lucide-react';
import { FURNITURE_CATALOGUE } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import {
  exportInventoryCSV,
  exportInventoryPDF,
  exportProjectJSON,
} from '../../utils/exportProject';
import { getBuildableRect, getPlotAreaSqM, polygonAreaSqM } from '../../utils/geometry';
import { formatArea, formatLength } from '../../utils/units';

interface ReviewExportViewProps {
  onOpenProjectsModal: () => void;
}

export function ReviewExportView({ onOpenProjectsModal }: ReviewExportViewProps) {
  const { project } = useHouseStore();
  const { plot, units, floors } = project;

  const totalPlotArea = getPlotAreaSqM(plot);
  const buildable = getBuildableRect(plot);
  const totalRooms = floors.reduce((a, f) => a + f.rooms.length, 0);
  const totalFurniture = floors.reduce((a, f) => a + f.furniture.length, 0);
  const totalCost = floors.reduce(
    (a, f) =>
      a +
      f.furniture.reduce((s, item) => {
        const cat = FURNITURE_CATALOGUE.find((c) => c.id === item.catalogId);
        return s + (cat?.estimatedPrice ?? 0);
      }, 0),
    0
  );

  return (
    <div className="export-dashboard">
      <div className="label-row">
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>{project.name} — Project Review & Export</h2>
          <p className="muted-text">
            Visualisation Only: A qualified engineer or architect must review any real building
            plan.
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={() => exportProjectJSON(project)}
          >
            <Download size={14} /> Export JSON
          </button>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={() => exportInventoryCSV(project)}
          >
            <Download size={14} /> Inventory CSV
          </button>
          <button
            type="button"
            className="btn-primary icon-text-btn"
            onClick={() => exportInventoryPDF(project)}
          >
            <FileText size={14} /> Inventory PDF
          </button>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={onOpenProjectsModal}
          >
            <FolderOpen size={14} /> Manage Projects
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="stats-grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Plot Area</span>
          <span className="kpi-value">{formatArea(totalPlotArea, units.area)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Buildable Area</span>
          <span className="kpi-value">{formatArea(buildable.areaSqM, units.area)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Floors / Rooms</span>
          <span className="kpi-value">
            {floors.length} / {totalRooms}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Furniture Items (Est.)</span>
          <span className="kpi-value">
            {totalFurniture} (${totalCost.toLocaleString()})
          </span>
        </div>
      </div>

      {/* Rooms Table */}
      <section className="card">
        <h3 className="card-title">Rooms Breakdown</h3>
        {totalRooms === 0 ? (
          <p className="muted-text">No rooms created yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Floor</th>
                <th>Room Name</th>
                <th>Area</th>
              </tr>
            </thead>
            <tbody>
              {floors.flatMap((f) =>
                f.rooms.map((r) => (
                  <tr key={r.id}>
                    <td>{f.name}</td>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td>{formatArea(polygonAreaSqM(r.vertices), units.area)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </section>

      {/* Furniture Inventory Table */}
      <section className="card">
        <h3 className="card-title">Furniture Inventory ({totalFurniture})</h3>
        {totalFurniture === 0 ? (
          <p className="muted-text">No furniture placed yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Floor</th>
                <th>Item</th>
                <th>Finish</th>
                <th>Dimensions (W × D × H)</th>
              </tr>
            </thead>
            <tbody>
              {floors.flatMap((f) =>
                f.furniture.map((item) => (
                  <tr key={item.id}>
                    <td>{f.name}</td>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{item.finish ?? 'standard'}</td>
                    <td>
                      {formatLength(item.sizeM.width, units.length)} ×{' '}
                      {formatLength(item.sizeM.depth, units.length)} ×{' '}
                      {formatLength(item.sizeM.height, units.length)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
