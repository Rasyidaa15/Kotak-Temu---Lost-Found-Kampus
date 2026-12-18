const tokens = (value) =>
  new Set(
    String(value || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .split(/\s+/)
      .filter((x) => x.length >= 3)
  );
const overlap = (a, b) => [...a].filter((x) => b.has(x)).length;

export function matchScore(item, report) {
  let score = item.category_id === report.category_id ? 40 : 0;
  const itemColor = String(item.color).trim().toLowerCase(),
    reportColor = String(report.color).trim().toLowerCase();
  if (itemColor === reportColor) score += 20;
  else if (overlap(tokens(itemColor), tokens(reportColor))) score += 10;
  const locationOverlap = overlap(tokens(item.found_location), tokens(report.lost_location));
  if (locationOverlap >= 2) score += 20;
  else if (locationOverlap === 1) score += 10;
  const days = Math.abs(new Date(item.found_at) - new Date(report.lost_at)) / 86400000;
  if (days <= 3) score += 10;
  else if (days <= 14) score += 5;
  score += Math.min(
    10,
    overlap(tokens(`${item.name} ${item.public_description}`), tokens(`${report.name} ${report.description}`)) * 2
  );
  return score;
}

export async function createMatches(db, item) {
  const [reports] = await db.execute("SELECT * FROM lost_reports WHERE status='open' AND category_id=? LIMIT 100", [
    item.category_id,
  ]);
  for (const report of reports) {
    const score = matchScore(item, report);
    if (score < 60) continue;
    const [match] = await db.execute(
      'INSERT IGNORE INTO item_matches(item_id,lost_report_id,score) VALUES(?,?,?)',
      [item.id, report.id, score]
    );
    if (!match.affectedRows) continue;
    await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
      report.owner_id,
      'item_match',
      'Kemungkinan Barang Cocok',
      `Barang #${item.id} (${item.name}) kemungkinan cocok dengan laporan kehilanganmu (Skor: ${score}%). Buka laporan untuk melihat detail dan ajukan klaim.`,
    ]);
    await db.execute("UPDATE lost_reports SET status='matched' WHERE id=? AND status='open'", [report.id]);
  }
}

export async function createMatchesForReport(db, report) {
  const [items] = await db.execute(
    "SELECT * FROM items WHERE status IN ('found','pending_claim') AND category_id=? LIMIT 100",
    [report.category_id]
  );
  let matched = false;
  for (const item of items) {
    const score = matchScore(item, report);
    if (score < 60) continue;
    const [match] = await db.execute(
      'INSERT IGNORE INTO item_matches(item_id,lost_report_id,score) VALUES(?,?,?)',
      [item.id, report.id, score]
    );
    if (!match.affectedRows) continue;
    matched = true;
    await db.execute('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)', [
      report.owner_id,
      'item_match',
      'Kemungkinan Barang Cocok',
      `Barang #${item.id} (${item.name}) kemungkinan cocok dengan laporan kehilanganmu (Skor: ${score}%). Buka laporan untuk melihat detail dan ajukan klaim.`,
    ]);
  }
  if (matched) {
    await db.execute("UPDATE lost_reports SET status='matched' WHERE id=? AND status='open'", [report.id]);
  }
}
