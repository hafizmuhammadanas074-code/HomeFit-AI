import { writeFileSync } from 'node:fs'
import { products, services } from '../lib/catalog'
const sql = ['-- Seed only catalogue content. No auth accounts or private records.']
for (const [table, rows] of [
  ['products', products],
  ['services', services],
] as const) {
  sql.push(
    'insert into public.hf_' +
      table +
      ' (id,data) values\n' +
      rows
        .map((row) => "('" + row.id + "','" + JSON.stringify(row).replaceAll("'", "''") + "')")
        .join(',\n') +
      '\non conflict (id) do nothing;'
  )
}
writeFileSync('supabase/seed.sql', sql.join('\n') + '\n')
