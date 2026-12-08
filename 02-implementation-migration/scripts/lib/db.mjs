// SQLite has no built-in regular expressions. This adds REGEXP so the SQL can use the same
// email pattern as the Project 01 app: email REGEXP '^[^\s@]+@[^\s@]+\.[^\s@]+$'
// (DB Browser for SQLite also provides REGEXP, so the queries run there too.)
const cache = new Map();
export function registerFunctions(db) {
  db.function('regexp', { deterministic: true }, (pattern, value) => {
    if (value === null || value === undefined) return 0;
    let re = cache.get(pattern);
    if (!re) { re = new RegExp(pattern); cache.set(pattern, re); }
    return re.test(String(value)) ? 1 : 0;
  });
}
