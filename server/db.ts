import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'minios.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS simulation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      title TEXT NOT NULL,
      input_json TEXT NOT NULL,
      output_json TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS process_records (
      pid INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('New', 'Ready', 'Running', 'Waiting', 'Terminated')),
      arrival_time INTEGER NOT NULL DEFAULT 0,
      burst_time INTEGER NOT NULL DEFAULT 1,
      remaining_time INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 1,
      memory_mb INTEGER NOT NULL DEFAULT 64,
      program_counter TEXT NOT NULL DEFAULT '0x1000',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scheduling_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_id INTEGER NOT NULL,
      algorithm TEXT NOT NULL,
      time_quantum INTEGER NOT NULL DEFAULT 0,
      avg_waiting_time REAL NOT NULL,
      avg_turnaround_time REAL NOT NULL,
      avg_response_time REAL NOT NULL,
      cpu_utilization REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (history_id) REFERENCES simulation_history(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS memory_configurations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_id INTEGER NOT NULL,
      mode TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      total_memory INTEGER NOT NULL,
      used_memory INTEGER NOT NULL,
      internal_frag INTEGER NOT NULL DEFAULT 0,
      external_frag INTEGER NOT NULL DEFAULT 0,
      page_faults INTEGER NOT NULL DEFAULT 0,
      page_hits INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (history_id) REFERENCES simulation_history(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deadlock_scenarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_id INTEGER NOT NULL,
      mode TEXT NOT NULL,
      num_processes INTEGER NOT NULL,
      num_resources INTEGER NOT NULL,
      is_safe INTEGER NOT NULL,
      safe_sequence_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (history_id) REFERENCES simulation_history(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS virtual_directories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER NULL,
      path TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (parent_id) REFERENCES virtual_directories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS virtual_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      directory_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      file_type TEXT NOT NULL DEFAULT 'text/plain',
      content TEXT NOT NULL DEFAULT '',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (directory_id) REFERENCES virtual_directories(id) ON DELETE CASCADE,
      UNIQUE(directory_id, name)
    );

    CREATE TABLE IF NOT EXISTS thread_simulations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_id INTEGER NOT NULL,
      mode TEXT NOT NULL,
      synchronized INTEGER NOT NULL DEFAULT 1,
      num_threads INTEGER NOT NULL,
      expected_value INTEGER NOT NULL DEFAULT 0,
      actual_value INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (history_id) REFERENCES simulation_history(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module TEXT NOT NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const settingsCount = db.prepare('SELECT COUNT(*) AS cnt FROM user_settings').get() as { cnt: number };
  if (settingsCount.cnt === 0) {
    const insertSetting = db.prepare('INSERT INTO user_settings (key, value) VALUES (?, ?)');
    insertSetting.run('theme', 'light');
    insertSetting.run('simulationSpeed', '1');
    insertSetting.run('fsStrategy', 'CONTIGUOUS');
    insertSetting.run('totalSimMemoryMB', '1024');
  }

  const dirCount = db.prepare('SELECT COUNT(*) AS cnt FROM virtual_directories').get() as { cnt: number };
  if (dirCount.cnt === 0) {
    const insertDir = db.prepare('INSERT INTO virtual_directories (name, parent_id, path) VALUES (?, ?, ?)');
    const rootId = Number(insertDir.run('root', null, '/').lastInsertRowid);
    const homeId = Number(insertDir.run('home', rootId, '/home').lastInsertRowid);
    const studentId = Number(insertDir.run('student', homeId, '/home/student').lastInsertRowid);
    const etcId = Number(insertDir.run('etc', rootId, '/etc').lastInsertRowid);
    const docsId = Number(insertDir.run('docs', studentId, '/home/student/docs').lastInsertRowid);

    const insertFile = db.prepare(
      'INSERT INTO virtual_files (directory_id, name, file_type, content, size_bytes) VALUES (?, ?, ?, ?, ?)'
    );
    const f1 = 'MiniOS Kernel Configuration\nscheduler=RR\ntime_quantum=2\npaging=LRU\nmax_processes=64\n';
    insertFile.run(etcId, 'kernel.conf', 'config', f1, Buffer.byteLength(f1, 'utf8'));

    const f2 = 'Welcome to MiniOS Virtual File System.\nThis disk is completely isolated from the host OS and stores blocks using Contiguous, Linked, or Indexed allocation computed by our C++ engine.\n';
    insertFile.run(studentId, 'README.md', 'markdown', f2, Buffer.byteLength(f2, 'utf8'));

    const f3 = 'OS Semester 5 Lab Notes:\n1. FCFS suffers from Convoy Effect.\n2. SJF minimizes average waiting time.\n3. Banker algorithm checks Need <= Work.\n';
    insertFile.run(docsId, 'os_notes.txt', 'text', f3, Buffer.byteLength(f3, 'utf8'));

    const f4 = Buffer.alloc(12288, 'A').toString('utf8').slice(0, 120) + '\n[Simulated 12 KB dataset payload]';
    insertFile.run(docsId, 'trace_dump.log', 'log', f4, 12288);
  }

  const procCount = db.prepare('SELECT COUNT(*) AS cnt FROM process_records').get() as { cnt: number };
  if (procCount.cnt === 0) {
    const insertProc = db.prepare(
      'INSERT INTO process_records (pid, name, state, arrival_time, burst_time, remaining_time, priority, memory_mb, program_counter) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertProc.run(101, 'systemd_init', 'Running', 0, 6, 4, 1, 128, '0x1040');
    insertProc.run(102, 'shell_bash', 'Ready', 1, 4, 4, 2, 96, '0x1080');
    insertProc.run(103, 'compiler_cpp', 'Ready', 2, 8, 8, 3, 256, '0x10C0');
    insertProc.run(104, 'disk_flushd', 'Waiting', 3, 3, 2, 2, 64, '0x1100');
  }

  const logCount = db.prepare('SELECT COUNT(*) AS cnt FROM activity_logs').get() as { cnt: number };
  if (logCount.cnt === 0) {
    logActivity('System', 'BOOT', 'MiniOS kernel environment initialized with C++20 native engine.', 'info');
  }
}

export function logActivity(module: string, eventType: string, message: string, severity: 'info' | 'success' | 'warning' | 'error' = 'info'): void {
  db.prepare(
    'INSERT INTO activity_logs (module, event_type, message, severity) VALUES (?, ?, ?, ?)'
  ).run(module, eventType, message, severity);
}
