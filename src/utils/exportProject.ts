import { jsPDF } from 'jspdf';
import { FURNITURE_CATALOGUE } from '../data/furnitureCatalogue';
import type { HouseProject } from '../types/house';
import { formatLength } from './units';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportProjectJSON(project: HouseProject) {
  const json = JSON.stringify(project, null, 2);
  triggerDownload(
    new Blob([json], { type: 'application/json' }),
    `${project.name.replace(/\s+/g, '_')}.myhouse3d.json`
  );
}

export function exportInventoryCSV(project: HouseProject) {
  const rows = [
    ['Floor', 'Name', 'Category', 'Style', 'Finish', 'Width', 'Depth', 'Height', 'Est. Price ($)'],
  ];
  for (const floor of project.floors) {
    for (const item of floor.furniture) {
      const cat = FURNITURE_CATALOGUE.find((c) => c.id === item.catalogId);
      rows.push([
        floor.name,
        item.name,
        item.category,
        item.style ?? '',
        item.finish ?? '',
        formatLength(item.sizeM.width, project.units.length),
        formatLength(item.sizeM.depth, project.units.length),
        formatLength(item.sizeM.height, project.units.length),
        String(cat?.estimatedPrice ?? ''),
      ]);
    }
  }
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `${project.name.replace(/\s+/g, '_')}_inventory.csv`
  );
}

export function exportInventoryPDF(project: HouseProject) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(`${project.name} — Furniture Inventory`, 14, 18);
  doc.setFontSize(9);
  doc.text('Visualisation Only: Not for construction.', 14, 24);

  let y = 34;
  let totalCost = 0;

  for (const floor of project.floors) {
    if (floor.furniture.length === 0) continue;
    doc.setFontSize(12);
    doc.text(`${floor.name} (${floor.furniture.length} items)`, 14, y);
    y += 6;
    doc.setFontSize(9);
    for (const item of floor.furniture) {
      const cat = FURNITURE_CATALOGUE.find((c) => c.id === item.catalogId);
      const price = cat?.estimatedPrice ?? 0;
      totalCost += price;
      const dims = `${formatLength(item.sizeM.width, project.units.length)} x ${formatLength(
        item.sizeM.depth,
        project.units.length
      )} x ${formatLength(item.sizeM.height, project.units.length)}`;
      doc.text(`• ${item.name} (${item.finish ?? 'standard'}) — ${dims}${price ? ` — $${price}` : ''}`, 16, y);
      y += 5;
      if (y > 278) {
        doc.addPage();
        y = 18;
      }
    }
    y += 4;
  }

  if (totalCost > 0) {
    doc.setFontSize(11);
    doc.text(`Estimated Total: $${totalCost.toLocaleString()}`, 14, Math.min(285, y + 4));
  }

  doc.save(`${project.name.replace(/\s+/g, '_')}_inventory.pdf`);
}

export function exportCanvasPNG(canvas: HTMLCanvasElement | null, filename: string) {
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}

export function export2DPlanPDF(canvas: HTMLCanvasElement | null, project: HouseProject) {
  if (!canvas) return;
  const imgData = canvas.toDataURL('image/png');
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(14);
  doc.text(`${project.name} — 2D Floor Plan (${project.floors[project.activeFloorIndex]?.name ?? ''})`, 14, 14);
  doc.setFontSize(9);
  doc.text('Visualisation Only: Not for construction. A qualified engineer or architect must check any real building plan.', 14, 20);
  doc.addImage(imgData, 'PNG', 14, 26, 265, 165);
  doc.save(`${project.name.replace(/\s+/g, '_')}_2D_plan.pdf`);
}
