"use client";
import { useMemo } from "react";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(s: string) {
  let h = esc(s);
  h = h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  h = h.replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>");
  // [131] = ช่องว่างให้เติม (Part 6)
  h = h.replace(/\[(1\d\d)\]/g, '<span class="blank">($1)</span>');
  // [[1]] = ตำแหน่งแทรกประโยค (Part 7)
  h = h.replace(/\[\[(\d)\]\]/g, '<span class="ins">[$1]</span>');
  return h;
}

function tableHtml(rows: string[]) {
  const cells = rows
    .filter((r) => !/^\|?\s*:?-{2,}/.test(r.trim()))
    .map((r) =>
      r
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim()),
    );
  if (!cells.length) return "";
  const [head, ...body] = cells;
  return (
    "<div class='overflow-x-auto'><table><thead><tr>" +
    head.map((c) => `<th>${inline(c)}</th>`).join("") +
    "</tr></thead><tbody>" +
    body.map((r) => "<tr>" + r.map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") +
    "</tbody></table></div>"
  );
}

export function renderRich(src: string): string {
  const docs = src.split(/\n-{3,}\n/);
  return docs
    .map((doc) => {
      const lines = doc.split("\n");
      const out: string[] = [];
      let para: string[] = [];
      let table: string[] = [];
      const flushPara = () => {
        if (para.length) out.push(`<p>${para.map(inline).join("<br/>")}</p>`);
        para = [];
      };
      const flushTable = () => {
        if (table.length) out.push(tableHtml(table));
        table = [];
      };
      for (const raw of lines) {
        const l = raw.replace(/\s+$/, "");
        if (l.trim().startsWith("|")) {
          flushPara();
          table.push(l);
          continue;
        }
        flushTable();
        if (!l.trim()) {
          flushPara();
        } else if (l.startsWith("## ")) {
          flushPara();
          out.push(`<div class="doc-title">${inline(l.slice(3))}</div>`);
        } else if (l.startsWith("### ")) {
          flushPara();
          out.push(`<h3>${inline(l.slice(4))}</h3>`);
        } else {
          para.push(l);
        }
      }
      flushPara();
      flushTable();
      return docs.length > 1 || /^## /m.test(doc) ? `<div class="doc">${out.join("")}</div>` : out.join("");
    })
    .join("");
}

/** ไฮไลต์ข้อความหลักฐาน (รองรับหลายช่วงคั่นด้วย " ... ") */
export function highlight(html: string, evidence?: string | string[]) {
  if (!evidence) return html;
  const list = (Array.isArray(evidence) ? evidence : [evidence])
    .flatMap((e) => e.split(/\s*(?:\.\.\.|…)\s*/))
    .map((e) => e.trim().replace(/^["“]|["”]$/g, ""))
    .filter((e) => e.length >= 4);
  let h = html;
  for (const ev of list) {
    const pat = esc(ev)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+")
      .replace(/['’]/g, "['’]");
    try {
      const re = new RegExp(`(${pat})(?![^<]*>)`, "i");
      h = h.replace(re, '<mark class="ev">$1</mark>');
    } catch {}
  }
  return h;
}

export default function RichText({
  text,
  evidence,
  className = "",
}: {
  text: string;
  evidence?: string | string[];
  className?: string;
}) {
  const html = useMemo(() => highlight(renderRich(text), evidence), [text, evidence]);
  return <div className={`passage ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
