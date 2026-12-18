const pageSize = 200;

export async function readAllRows(makeQuery) {
  const rows = [];

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await makeQuery().range(start, start + pageSize - 1);
    if (error) throw error;

    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}
