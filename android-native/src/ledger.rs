use rusqlite::{params, Connection, Result};
use std::path::Path;

#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    Opening,
    Expense,
    Income,
}

impl Kind {
    pub fn title(self) -> &'static str {
        match self {
            Self::Opening => "Opening balance",
            Self::Expense => "Expense",
            Self::Income => "Income",
        }
    }
}

pub struct Record {
    pub title: String,
    pub date: String,
    pub cents: i64,
}

pub struct Summary {
    pub balance: i64,
    pub started: bool,
    pub recent: Vec<Record>,
}

impl Summary {
    fn read(db: &Connection) -> Result<Self> {
        let (balance, started) = db.query_row(
            "SELECT coalesce(sum(cents), 0), count(*) > 0 FROM entries",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        let mut stmt = db.prepare(
            "SELECT title, strftime('%Y-%m-%d · %H:%M', created, 'unixepoch', 'localtime'), cents
             FROM entries ORDER BY id DESC LIMIT 30",
        )?;
        let recent = stmt
            .query_map([], |row| {
                Ok(Record {
                    title: row.get(0)?,
                    date: row.get(1)?,
                    cents: row.get(2)?,
                })
            })?
            .collect::<Result<Vec<_>>>()?;
        Ok(Self {
            balance,
            started,
            recent,
        })
    }
}

pub struct Ledger {
    db: Connection,
    pub summary: Summary,
}

impl Ledger {
    pub fn open(dir: &Path) -> Result<Self> {
        let db = Connection::open(dir.join("ledger.sqlite3"))?;
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS entries(
                 id INTEGER PRIMARY KEY,
                 kind TEXT NOT NULL CHECK(kind IN ('Opening balance', 'Expense', 'Income')),
                 title TEXT NOT NULL,
                 cents INTEGER NOT NULL,
                 created INTEGER NOT NULL DEFAULT (strftime('%s','now')),
                 CHECK((kind='Opening balance' AND cents>=0) OR (kind='Income' AND cents>0)
                       OR (kind='Expense' AND cents<0))
             );
             CREATE UNIQUE INDEX IF NOT EXISTS opening_once ON entries(kind) WHERE kind='Opening balance';",
        )?;
        let summary = Summary::read(&db)?;
        Ok(Self { db, summary })
    }

    pub fn save(&mut self, kind: Kind, title: &str, magnitude: i64) -> Result<()> {
        let cents = if kind == Kind::Expense {
            -magnitude
        } else {
            magnitude
        };
        let tx = self.db.transaction()?;
        tx.execute(
            "INSERT INTO entries(kind,title,cents) VALUES(?,?,?)",
            params![kind.title(), title, cents],
        )?;
        let summary = Summary::read(&tx)?;
        tx.commit()?;
        self.summary = summary;
        Ok(())
    }
}

// Convert typed decimal digits directly to minor units.
pub fn cents(text: &str) -> Option<i64> {
    let (whole, fraction) = text.split_once('.').unwrap_or((text, ""));
    if whole.is_empty()
        || whole.len() > 9
        || fraction.len() > 2
        || !whole
            .bytes()
            .chain(fraction.bytes())
            .all(|b| b.is_ascii_digit())
    {
        return None;
    }
    let minor: i64 = match fraction.len() {
        0 => 0,
        1 => fraction.parse::<i64>().ok()? * 10,
        _ => fraction.parse().ok()?,
    };
    Some(whole.parse::<i64>().ok()? * 100 + minor)
}

pub fn money(value: i64) -> String {
    let magnitude = value.unsigned_abs();
    let digits = (magnitude / 100).to_string();
    let mut out = String::new();
    if value < 0 {
        out.push('−');
    }
    for (i, digit) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(digit);
    }
    if magnitude % 100 != 0 {
        out.push_str(&format!(".{:02}", magnitude % 100));
    }
    out
}
