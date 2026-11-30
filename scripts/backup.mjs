#!/usr/bin/env node
// Cópia de segurança lógica do Neon: exporta todas as tabelas públicas e a lista de objetos do bucket.
// Uso: node scripts/backup.mjs [arquivo-saida.json]  (lê .env.local; requer DATABASE_URL_UNPOOLED e AWS_*)
// Guarde o arquivo em local seguro e restrito: ele contém dados pessoais.
// Observação: o Neon também mantém histórico para restauração instantânea (instant restore) por branch.
import { writeFileSync } from "node:fs";
import { getPool } from "./neon-pool.mjs";

export const TABLES = ["programs", "settings", "profiles", "participant_records", "invitations", "consents", "cohorts", "cohort_members", "schools", "school_contacts",
  "courses", "course_versions", "course_answer_keys", "enrollments", "lesson_progress", "drafts", "quiz_attempts", "submissions", "certification_requests", "certification_events",
  "lesson_questions", "lesson_answers", "cohort_posts", "support_reports", "mentor_slots", "mentorship_requests", "followup_notes", "notifications", "reminder_prefs",
  "portfolio_items", "events", "event_registrations", "evidences", "projects", "project_members", "project_tasks", "hackathons", "hackathon_registrations", "hackathon_scores",
  "program_goals", "deliverables", "lesson_plans", "references_women", "pathways", "access_conditions", "diagnostics", "publications", "audit_log", "notification_counters", "ai_usage"];

export async function backup() {
  const pool = await getPool(true);
  const out = { created_at: new Date().toISOString(), tables: {}, files: [] };
  for (const t of TABLES) out.tables[t] = (await pool.query(`select * from public.${t}`)).rows;
  await pool.end();
  try {
    const { ListObjectsV2Command } = await import("@aws-sdk/client-s3");
    const { s3, BUCKET } = await import("../tests/storage-node.mjs");
    let token;
    do { const r = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, ContinuationToken: token })); (r.Contents || []).forEach((o) => out.files.push(o.Key)); token = r.IsTruncated ? r.NextContinuationToken : undefined; } while (token);
  } catch (e) { out.files_error = e.message; }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2] || `backup-techgirl-${new Date().toISOString().slice(0, 10)}.json`;
  const b = await backup();
  writeFileSync(file, JSON.stringify(b), { mode: 0o600 });
  console.log(`Backup salvo em ${file}: ${Object.entries(b.tables).map(([t, r]) => `${t}=${r.length}`).join(", ")}; arquivos=${b.files.length}`);
}
