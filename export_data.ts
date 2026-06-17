import * as dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import { createPool } from './src/db/index.ts';

async function runExport() {
  console.log("Starting data export...");
  const pool = createPool();

  const tables = [
    { name: "products", query: "SELECT * FROM products ORDER BY id ASC;" },
    { name: "customers", query: "SELECT * FROM customers ORDER BY id ASC;" },
    { name: "documents", query: "SELECT * FROM documents ORDER BY id ASC;" },
    { name: "document_items", query: "SELECT * FROM document_items ORDER BY id ASC;" },
    { name: "activity_logs", query: "SELECT * FROM activity_logs ORDER BY id ASC;" }
  ];

  const exportsDir = path.join(process.cwd(), 'exports');
  if (!fs.existsSync(exportsDir)) {
    fs.mkdirSync(exportsDir, { recursive: true });
  }

  // Escaping functions
  function toCSV(data: any[]): string {
    if (data.length === 0) return "";
    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(",")];
    for (const row of data) {
      const values = headers.map(header => {
        let val = row[header];
        if (val === null || val === undefined) {
          return "";
        }
        if (val instanceof Date) {
          val = val.toISOString();
        }
        val = String(val);
        // Escape double quotes and enclose fields containing quotes, commas, or newlines in double quotes
        if (val.includes('"') || val.includes(',') || val.includes('\n') || val.includes('\r')) {
          val = `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      });
      csvRows.push(values.join(","));
    }
    return csvRows.join("\n");
  }

  function toSQL(tableName: string, data: any[]): string {
    if (data.length === 0) return `-- No data to INSERT into ${tableName}\n`;
    const headers = Object.keys(data[0]);
    const sqlRows: string[] = [];
    sqlRows.push(`-- Exported data for table: ${tableName}`);
    for (const row of data) {
      const colsList = headers.map(h => `"${h}"`).join(", ");
      const valsList = headers.map(header => {
        const val = row[header];
        if (val === null || val === undefined) {
          return "NULL";
        }
        if (typeof val === "boolean") {
          return val ? "true" : "false";
        }
        if (typeof val === "number") {
          return String(val);
        }
        if (val instanceof Date) {
          return `'${val.toISOString().replace(/'/g, "''")}'`;
        }
        return `'${String(val).replace(/'/g, "''")}'`;
      }).join(", ");
      sqlRows.push(`INSERT INTO "${tableName}" (${colsList}) VALUES (${valsList});`);
    }
    return sqlRows.join("\n") + "\n";
  }

  try {
    for (const t of tables) {
      console.log(`Querying table ${t.name}...`);
      const result = await pool.query(t.query);
      const rows = result.rows;
      console.log(`Retrieved ${rows.length} rows from ${t.name}`);

      // 1. JSON Export
      const jsonPath = path.join(exportsDir, `${t.name}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(rows, null, 2), 'utf-8');
      console.log(`Saved JSON: ${jsonPath}`);

      // 2. CSV Export
      const csvPath = path.join(exportsDir, `${t.name}.csv`);
      fs.writeFileSync(csvPath, toCSV(rows), 'utf-8');
      console.log(`Saved CSV: ${csvPath}`);

      // 3. SQL INSERT Dump
      const sqlPath = path.join(exportsDir, `${t.name}.sql`);
      fs.writeFileSync(sqlPath, toSQL(t.name, rows), 'utf-8');
      console.log(`Saved SQL: ${sqlPath}`);
    }

    console.log("Export process completed successfully.");
  } catch (error) {
    console.error("Export process failed:", error);
  } finally {
    await pool.end();
  }
}

runExport();
