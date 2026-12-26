export function generateSql(schema, dialect = "postgresql") {
  const tables = schema?.tables || [];
  const relations = schema?.relations || [];
  const q = (id) => (dialect === "mysql" ? `\`${id}\`` : `"${id}"`);

  const lines = [];
  for (const t of tables) {
    const colDefs = (t.columns || []).map((c) => {
      const parts = [`  ${q(c.name)} ${c.type}`];
      if (c.pk) parts.push("PRIMARY KEY");
      if (c.unique && !c.pk) parts.push("UNIQUE");
      if (!c.nullable && !c.pk) parts.push("NOT NULL");
      if (c.default) parts.push(`DEFAULT ${c.default}`);
      return parts.join(" ");
    });
    lines.push(`CREATE TABLE IF NOT EXISTS ${q(t.name)} (\n${colDefs.join(",\n")}\n);`);
  }

  for (const r of relations) {
    lines.push(
      `ALTER TABLE ${q(r.fromTable)} ADD CONSTRAINT fk_${r.fromTable}_${r.fromCol} ` +
        `FOREIGN KEY (${q(r.fromCol)}) REFERENCES ${q(r.toTable)}(${q(r.toCol)});`
    );
  }
  return lines.join("\n\n");
}

export function diffSchemas(prevSchema, nextSchema) {
  const prevTables = new Map((prevSchema?.tables || []).map((t) => [t.name, t]));
  const nextTables = new Map((nextSchema?.tables || []).map((t) => [t.name, t]));

  const addedTables = [];
  const droppedTables = [];
  const columnChanges = [];
  const warnings = [];

  for (const [name, tbl] of nextTables.entries()) {
    if (!prevTables.has(name)) addedTables.push(name);
    else {
      const prevCols = new Map((prevTables.get(name).columns || []).map((c) => [c.name, c]));
      const nextCols = new Map((tbl.columns || []).map((c) => [c.name, c]));
      for (const [colName, col] of nextCols.entries()) {
        if (!prevCols.has(colName)) columnChanges.push({ table: name, type: "ADD", column: colName, detail: col.type });
        else if (prevCols.get(colName).type !== col.type) {
          columnChanges.push({ table: name, type: "ALTER_TYPE", column: colName, detail: `${prevCols.get(colName).type} -> ${col.type}` });
          warnings.push(`Type change on ${name}.${colName} may require casting.`);
        }
      }
      for (const colName of prevCols.keys()) {
        if (!nextCols.has(colName)) {
          columnChanges.push({ table: name, type: "DROP", column: colName, detail: "Destructive column drop" });
          warnings.push(`Dropping column ${name}.${colName} causes data loss.`);
        }
      }
    }
  }

  for (const name of prevTables.keys()) {
    if (!nextTables.has(name)) {
      droppedTables.push(name);
      warnings.push(`Dropping table ${name} is destructive.`);
    }
  }

  const sqlLines = [];
  for (const tName of addedTables) {
    const t = nextTables.get(tName);
    sqlLines.push(`CREATE TABLE "${tName}" ("id" UUID PRIMARY KEY);`);
  }
  for (const c of columnChanges) {
    if (c.type === "ADD") sqlLines.push(`ALTER TABLE "${c.table}" ADD COLUMN "${c.column}" TEXT;`);
    if (c.type === "DROP") sqlLines.push(`-- WARNING: ALTER TABLE "${c.table}" DROP COLUMN "${c.column}";`);
  }
  for (const tName of droppedTables) {
    sqlLines.push(`-- WARNING: DROP TABLE "${tName}";`);
  }

  return {
    addedTables,
    droppedTables,
    columnChanges,
    warnings,
    migrationSql: sqlLines.join("\n") || "-- No schema differences detected."
  };
}
