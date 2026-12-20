#!/usr/bin/env node
import { summarizeChecks, countFormalReviews, buildRow, formatTable } from "./chat-render.js";

/**
 * Summarizes CI check runs returned by a pull request.
 * @param {Array<{name:string, status:string, conclusion:string}>} checkRuns
 * @returns {{green:boolean, failed:string[], pending:string[]}}
 */
export function summarizeChecks(checkRuns) {
  const results = checkRuns.map(r => ({ name: r.name, status: r.status, conclusion: r.conclusion }));
  const ok = results.length > 0 && results.every(r => r.status === "completed" && r.conclusion === "success");
  const failed = results.filter(r => r.conclusion !== "success").map(r => r.name);
  const pending = results.filter(r => r.status === "in_progress" && r.conclusion === null).map(r => r.name);
  return { green: ok, failed, pending };
}

/**
 * Counts formal review states among review records.
 * Formal outcomes are "COMMENTED" and "APPROVED"; "CHANGES_REQUESTED" is a request, not a review outcome.
 * @param {Array<{state:string}>} reviews
 * @returns {number}
 */
export function countFormalReviews(reviews) {
  if (!Array.isArray(reviews)) return 0;
  return reviews.filter(r => r && (r.state === "COMMENTED" || r.state === "APPROVED")).length;
}

/**
 * Builds a row representation for a PR using check runs and review records.
 * @param {Object} pr - PR object (may contain number, draft, mergeable_state, title)
 * @param {Array} checkRuns - check results
 * @param {Array} reviews - review records
 * @returns {Object}
 */
export function buildRow(pr, checkRuns, reviews) {
  const checks = summarizeChecks(checkRuns);
  return {
    number: pr.number,
    draft: pr.draft ?? false,
    mergeable_state: pr.mergeable_state ?? "clean",
    title: pr.title ?? "",
    ciGreen: checks.green,
    androidRed: checkRuns.some(c => c.name === "build-android" && c.status === "completed" && c.conclusion === "failure"),
    reviews: countFormalReviews(reviews),
    ...pr
  };
}

/**
 * Formats a list of rows into a markdown table.
 * @param {Array<Object>} rows
 * @returns {string}
 */
export function formatTable(rows) {
  if (!rows || rows.length === 0) return "";
  const header = "| # | draft | mergeable_state | title | CI | android | reviews |";
  const sep = "|---:|---:|---:|---:|---:|---:|---:|---:|";
  const body = rows.map(r => `${r.number}: ${String(r.draft ?? "true").toLowerCase()} | ${r.mergeable_state} | ${r.title} | ${r.ciGreen ? "green" : "red"} | ${r.androidRed ? "red" : ""} | ${r.reviews} |`).join("\n");
  return `[hdr]\n${sep}\n${body}`;
}
