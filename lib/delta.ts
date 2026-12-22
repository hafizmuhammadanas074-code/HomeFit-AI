import { State, tables, Table } from './types'
export function delta(before: State, after: State) {
  const ops: { table: Table; before?: { id: string }; after?: { id: string } }[] = []
  for (const table of tables) {
    const byId = (rows: { id: string }[]) => new Map(rows.map((row) => [row.id, row]))
    const a = byId(before[table]),
      b = byId(after[table])
    for (const key of new Set([...a.keys(), ...b.keys()])) {
      const old = a.get(key),
        next = b.get(key)
      if (JSON.stringify(old) !== JSON.stringify(next)) ops.push({ table, before: old, after: next })
    }
  }
  return ops
}
