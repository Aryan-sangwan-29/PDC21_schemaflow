import { escapeHtml } from "./ui.js";

export function renderErDiagram(container, schema, { selectedTableId, onSelect, onMove }) {
  const tables = schema?.tables || [];
  const relations = schema?.relations || [];
  const byName = new Map(tables.map((t) => [t.name, t]));

  const svgPaths = relations
    .map((r) => {
      const a = byName.get(r.fromTable);
      const b = byName.get(r.toTable);
      if (!a || !b) return "";
      const x1 = (a.x || 80) + 122;
      const y1 = (a.y || 90) + 20;
      const x2 = (b.x || 420) + 122;
      const y2 = (b.y || 90) + 20;
      const cx = (x1 + x2) / 2;
      return `<path d="M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 3" opacity="0.85" />`;
    })
    .join("");

  container.innerHTML = `
    <div class="sf-canvas-stage" id="erStage">
      <svg class="sf-edges-svg">${svgPaths}</svg>
      ${tables
        .map(
          (t) => `
          <div class="sf-node ${t.id === selectedTableId ? "selected" : ""}" data-table-id="${escapeHtml(t.id)}" style="left:${Number(t.x || 60)}px;top:${Number(t.y || 60)}px;">
            <div class="sf-node-head">
              <span>${escapeHtml(t.name)}</span>
              <span class="sf-mono sf-muted">${(t.columns || []).length} cols</span>
            </div>
            ${(t.columns || [])
              .map(
                (c) => `
                <div class="sf-node-col">
                  <span>${c.pk ? "🔑 " : ""}${escapeHtml(c.name)}</span>
                  <span class="sf-mono sf-muted">${escapeHtml(c.type)}</span>
                </div>`
              )
              .join("")}
          </div>`
        )
        .join("")}
    </div>
  `;

  const stage = container.querySelector("#erStage");
  let activeDrag = null;

  stage.querySelectorAll(".sf-node").forEach((node) => {
    node.addEventListener("pointerdown", (e) => {
      const id = node.dataset.tableId;
      onSelect?.(id);
      const rect = stage.getBoundingClientRect();
      activeDrag = {
        id,
        node,
        offsetX: e.clientX - rect.left - node.offsetLeft,
        offsetY: e.clientY - rect.top - node.offsetTop
      };
      node.setPointerCapture(e.pointerId);
    });

    node.addEventListener("pointermove", (e) => {
      if (!activeDrag || activeDrag.node !== node) return;
      const rect = stage.getBoundingClientRect();
      const x = Math.max(12, Math.min(rect.width - node.offsetWidth - 12, e.clientX - rect.left - activeDrag.offsetX));
      const y = Math.max(12, Math.min(rect.height - node.offsetHeight - 12, e.clientY - rect.top - activeDrag.offsetY));
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
    });

    node.addEventListener("pointerup", () => {
      if (!activeDrag || activeDrag.node !== node) return;
      const x = parseInt(node.style.left, 10) || 0;
      const y = parseInt(node.style.top, 10) || 0;
      onMove?.(activeDrag.id, x, y);
      activeDrag = null;
    });
  });
}
