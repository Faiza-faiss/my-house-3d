import { useState } from 'react';
import { Compass, HelpCircle, Layers, Maximize2, Move, Ruler } from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';
import type { CardinalSide } from '../types/house';
import { AREA_UNIT_LABELS, convertAreaToSqMeters, parseLengthInput } from '../utils/units';
import { LengthInput } from './LengthInput';

export function PlotSetup() {
  const {
    project,
    showTips,
    setPlotDimensions,
    setPlotMode,
    setPlotVertices,
    setRoadSide,
    setNorthAngle,
    setSetback,
    setFloorsCount,
    setDefaultFloorHeight,
    setWallThickness,
  } = useHouseStore();

  const { plot, units } = project;
  const [areaHelperOpen, setAreaHelperOpen] = useState(false);
  const [knownAreaText, setKnownAreaText] = useState('1200');
  const [areaShape, setAreaShape] = useState<'square' | 'known_width'>('known_width');
  const [knownSideText, setKnownSideText] = useState(`30'`);
  const [areaError, setAreaError] = useState<string | null>(null);

  const applyKnownArea = () => {
    const areaVal = parseFloat(knownAreaText);
    if (!Number.isFinite(areaVal) || areaVal <= 0) {
      setAreaError('Enter a valid positive area.');
      return;
    }
    const areaSqM = convertAreaToSqMeters(areaVal, units.area);
    if (areaShape === 'square') {
      const side = Math.sqrt(areaSqM);
      setPlotDimensions(side, side);
      setAreaError(null);
      return;
    }
    const sideM = parseLengthInput(knownSideText, units.length);
    if (!sideM || sideM <= 0) {
      setAreaError(`Enter a valid side length (e.g. 30' or 9 m).`);
      return;
    }
    const otherSideM = areaSqM / sideM;
    setPlotDimensions(sideM, otherSideM);
    setAreaError(null);
  };

  const addCorner = () => {
    const verts = [...plot.vertices];
    if (verts.length < 3) {
      setPlotVertices([
        { x: 0, y: 0 },
        { x: plot.widthM, y: 0 },
        { x: plot.widthM, y: plot.lengthM },
        { x: 0, y: plot.lengthM },
      ]);
      return;
    }
    const last = verts[verts.length - 1];
    const first = verts[0];
    verts.push({
      x: Number(((last.x + first.x) / 2 + 0.8).toFixed(2)),
      y: Number(((last.y + first.y) / 2 + 0.8).toFixed(2)),
    });
    setPlotVertices(verts);
  };

  const resetPolygonToRect = () => {
    setPlotVertices([
      { x: 0, y: 0 },
      { x: plot.widthM, y: 0 },
      { x: plot.widthM, y: plot.lengthM },
      { x: 0, y: plot.lengthM },
    ]);
  };

  return (
    <div className="panel-scroll">
      {showTips && (
        <div className="tip-box">
          <HelpCircle size={16} />
          <span>
            Enter your plot size in any unit (like <code>30&apos;</code> or <code>9.1 m</code>).
            You can switch units anytime without changing real dimensions.
          </span>
        </div>
      )}

      {/* Plot Shape Mode */}
      <section className="card">
        <h3 className="card-title">
          <Maximize2 size={16} /> Plot Shape & Size
        </h3>
        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn ${plot.mode === 'rect' ? 'active' : ''}`}
            onClick={() => setPlotMode('rect')}
          >
            Rectangle
          </button>
          <button
            type="button"
            className={`seg-btn ${plot.mode === 'polygon' ? 'active' : ''}`}
            onClick={() => setPlotMode('polygon')}
          >
            Irregular (Corners)
          </button>
        </div>

        {plot.mode === 'rect' ? (
          <>
            <div className="grid-2">
              <LengthInput
                id="plot-width"
                label="Width (East–West)"
                valueM={plot.widthM}
                unit={units.length}
                minM={2}
                maxM={300}
                onChangeM={(w) => setPlotDimensions(w, plot.lengthM)}
              />
              <LengthInput
                id="plot-length"
                label="Length (North–South)"
                valueM={plot.lengthM}
                unit={units.length}
                minM={2}
                maxM={300}
                onChangeM={(l) => setPlotDimensions(plot.widthM, l)}
              />
            </div>

            <button
              type="button"
              className="link-btn"
              onClick={() => setAreaHelperOpen((v) => !v)}
            >
              {areaHelperOpen ? 'Hide area calculator' : 'Know only the plot area?'}
            </button>

            {areaHelperOpen && (
              <div className="sub-card">
                <div className="field-group">
                  <label htmlFor="known-area" className="field-label">
                    Total Area ({AREA_UNIT_LABELS[units.area]})
                  </label>
                  <input
                    id="known-area"
                    type="number"
                    min="1"
                    step="any"
                    className="text-input"
                    value={knownAreaText}
                    onChange={(e) => setKnownAreaText(e.target.value)}
                  />
                </div>
                <div className="segmented-control compact">
                  <button
                    type="button"
                    className={`seg-btn ${areaShape === 'known_width' ? 'active' : ''}`}
                    onClick={() => setAreaShape('known_width')}
                  >
                    I know one side
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${areaShape === 'square' ? 'active' : ''}`}
                    onClick={() => setAreaShape('square')}
                  >
                    Square plot
                  </button>
                </div>
                {areaShape === 'known_width' && (
                  <div className="field-group">
                    <label htmlFor="known-side" className="field-label">
                      Width (one side)
                    </label>
                    <input
                      id="known-side"
                      type="text"
                      className="text-input"
                      value={knownSideText}
                      onChange={(e) => setKnownSideText(e.target.value)}
                      placeholder="e.g. 30' or 9 m"
                    />
                  </div>
                )}
                {areaError && <span className="field-error">{areaError}</span>}
                <button type="button" className="btn-primary full-width" onClick={applyKnownArea}>
                  Calculate Plot Dimensions
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="sub-card">
            <p className="muted-text">
              Drag the blue corner handles on the plot preview to shape an irregular plot.
            </p>
            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={addCorner}>
                + Add Corner
              </button>
              <button type="button" className="btn-secondary" onClick={resetPolygonToRect}>
                Reset to Rectangle
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Road & North */}
      <section className="card">
        <h3 className="card-title">
          <Compass size={16} /> Road & North Direction
        </h3>
        <div className="field-group">
          <span className="field-label">Road-facing side</span>
          <div className="segmented-control">
            {(['N', 'S', 'E', 'W'] as CardinalSide[]).map((side) => (
              <button
                key={side}
                type="button"
                className={`seg-btn ${plot.roadSide === side ? 'active' : ''}`}
                onClick={() => setRoadSide(side)}
              >
                {side === 'N' ? 'North' : side === 'S' ? 'South' : side === 'E' ? 'East' : 'West'}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="label-row">
            <label htmlFor="north-angle" className="field-label">
              North Direction
            </label>
            <span className="badge">{Math.round(plot.northAngleDeg)}°</span>
          </div>
          <input
            id="north-angle"
            type="range"
            min={0}
            max={355}
            step={5}
            value={plot.northAngleDeg}
            onChange={(e) => setNorthAngle(Number(e.target.value))}
            className="range-input"
          />
          <div className="btn-row">
            {[0, 90, 180, 270].map((deg) => (
              <button
                key={deg}
                type="button"
                className={`chip-btn ${plot.northAngleDeg === deg ? 'active' : ''}`}
                onClick={() => setNorthAngle(deg)}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Setbacks */}
      <section className="card">
        <h3 className="card-title">
          <Move size={16} /> Open Space (Setbacks)
        </h3>
        <div className="grid-2">
          <LengthInput
            id="setback-north"
            label="North (Top)"
            valueM={plot.setbacksM.north}
            unit={units.length}
            minM={0}
            maxM={50}
            onChangeM={(m) => setSetback('north', m)}
          />
          <LengthInput
            id="setback-south"
            label="South (Bottom)"
            valueM={plot.setbacksM.south}
            unit={units.length}
            minM={0}
            maxM={50}
            onChangeM={(m) => setSetback('south', m)}
          />
          <LengthInput
            id="setback-west"
            label="West (Left)"
            valueM={plot.setbacksM.west}
            unit={units.length}
            minM={0}
            maxM={50}
            onChangeM={(m) => setSetback('west', m)}
          />
          <LengthInput
            id="setback-east"
            label="East (Right)"
            valueM={plot.setbacksM.east}
            unit={units.length}
            minM={0}
            maxM={50}
            onChangeM={(m) => setSetback('east', m)}
          />
        </div>
      </section>

      {/* Floors & Wall Thickness */}
      <section className="card">
        <h3 className="card-title">
          <Layers size={16} /> Floors & Wall Thickness
        </h3>
        <div className="field-group">
          <span className="field-label">Number of Floors</span>
          <div className="segmented-control">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`seg-btn ${plot.defaultFloorsCount === n ? 'active' : ''}`}
                onClick={() => setFloorsCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <LengthInput
          id="floor-height"
          label="Floor Height"
          valueM={plot.defaultFloorHeightM}
          unit={units.length}
          minM={2.1}
          maxM={6}
          onChangeM={setDefaultFloorHeight}
        />

        <div className="grid-2">
          <LengthInput
            id="outer-wall"
            label="Outer Wall"
            valueM={plot.outerWallThicknessM}
            unit={units.length}
            minM={0.08}
            maxM={0.6}
            onChangeM={(m) => setWallThickness('outer', m)}
          />
          <LengthInput
            id="inner-wall"
            label="Inner Wall"
            valueM={plot.innerWallThicknessM}
            unit={units.length}
            minM={0.05}
            maxM={0.4}
            onChangeM={(m) => setWallThickness('inner', m)}
          />
        </div>
      </section>

      <div className="summary-footer">
        <Ruler size={14} />
        <span>
          Stored internally in meters ({plot.widthM.toFixed(2)}m × {plot.lengthM.toFixed(2)}m)
        </span>
      </div>
    </div>
  );
}
