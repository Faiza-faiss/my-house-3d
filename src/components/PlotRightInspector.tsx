import { useHouseStore } from '../store/useHouseStore';
import { getBuildableRect, getPlotAreaSqM, getPlotVertices } from '../utils/geometry';
import { formatArea, formatLength } from '../utils/units';

export function PlotRightInspector() {
  const { project } = useHouseStore();
  const { plot, units } = project;
  const vertices = getPlotVertices(plot);
  const totalArea = getPlotAreaSqM(plot);
  const buildable = getBuildableRect(plot);

  return (
    <div className="panel-scroll">
      <section className="card">
        <h3 className="card-title">Plot Summary</h3>
        <div className="kpi-card" style={{ padding: 10 }}>
          <span className="kpi-label">Total Plot Area</span>
          <strong className="kpi-value" style={{ fontSize: 17 }}>
            {formatArea(totalArea, units.area)}
          </strong>
        </div>
        <div className="kpi-card" style={{ padding: 10 }}>
          <span className="kpi-label">Buildable Area</span>
          <strong className="kpi-value" style={{ fontSize: 17 }}>
            {formatArea(buildable.areaSqM, units.area)}
          </strong>
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">Dimensions & Orientation</h3>
        <div className="room-list">
          <div className="room-list-item">
            <span className="room-item-name">Shape</span>
            <span className="room-item-area">{plot.mode === 'rect' ? 'Rectangle' : 'Polygon'}</span>
          </div>
          <div className="room-list-item">
            <span className="room-item-name">Width</span>
            <span className="room-item-area">{formatLength(plot.widthM, units.length)}</span>
          </div>
          <div className="room-list-item">
            <span className="room-item-name">Length</span>
            <span className="room-item-area">{formatLength(plot.lengthM, units.length)}</span>
          </div>
          <div className="room-list-item">
            <span className="room-item-name">Road Access</span>
            <span className="room-item-area">{plot.roadSide}</span>
          </div>
          <div className="room-list-item">
            <span className="room-item-name">North Angle</span>
            <span className="room-item-area">{Math.round(plot.northAngleDeg)}°</span>
          </div>
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">Boundary Coordinates ({vertices.length})</h3>
        <div className="room-list">
          {vertices.map((v, i) => (
            <div key={i} className="room-list-item">
              <span className="room-item-name">Corner {i + 1}</span>
              <span className="room-item-area">
                ({formatLength(v.x, units.length)}, {formatLength(v.y, units.length)})
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
