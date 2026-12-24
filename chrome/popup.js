"use strict";
/* global LD, chrome */

const t = (key, subs) => chrome.i18n.getMessage(key, subs) || key;
const $ = (id) => document.getElementById(id);

document.documentElement.lang = chrome.i18n.getUILanguage();
document.documentElement.dir = chrome.i18n.getMessage("@@bidi_dir") || "ltr";
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
$("q").placeholder = t("searchPlaceholder");
$("site").setAttribute("aria-label", t("siteLabel"));
$("sort").setAttribute("aria-label", t("sortLabel"));

function openTab(url) {
  chrome.tabs.create({ url });
}

function failText(err) {
  return err && err.message === "unreachable" ? t("errorUnreachable") : t("errorGeneric");
}

// ---- submit this site
let tabUrl = null;

async function initSubmit() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabUrl = tab && tab.url ? LD.submittableUrl(tab.url) : null;
  $("tab-domain").textContent = tabUrl ? new URL(tabUrl).hostname : t("notSubmittable");
  $("submit").disabled = !tabUrl;
  $("submit-all").disabled = !tabUrl;
  try {
    const sites = await LD.sites();
    for (const s of sites) {
      const opt = document.createElement("option");
      opt.value = s.key;
      opt.textContent = s.name;
      if (s.key === "launchdir") opt.selected = true;
      $("site").append(opt);
    }
  } catch (err) {
    $("tab-domain").textContent = failText(err);
  }
}

$("submit").addEventListener("click", async () => {
  if (!tabUrl) return;
  try {
    const plan = await LD.plan(tabUrl, [$("site").value || "launchdir"]);
    if (plan.sites[0]) openTab(plan.sites[0].submit_page);
  } catch (err) {
    $("tab-domain").textContent = failText(err);
  }
});

$("submit-all").addEventListener("click", async () => {
  if (!tabUrl) return;
  const list = $("plan");
  list.replaceChildren();
  try {
    const plan = await LD.plan(tabUrl, ["all"]);
    for (const s of plan.sites) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = s.submit_page;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = s.name;
      li.append(a);
      list.append(li);
    }
    list.hidden = false;
  } catch (err) {
    $("tab-domain").textContent = failText(err);
  }
});

// ---- launches
let timer = null;
let seq = 0;

async function loadLaunches() {
  const mine = ++seq;
  const q = $("q").value;
  const sort = q.trim() ? "relevance" : $("sort").value;
  $("status").textContent = t("loading");
  try {
    const res = await LD.search(q, sort);
    if (mine !== seq) return;
    const list = $("launches");
    list.replaceChildren();
    for (const item of res.items) {
      const first = item.found_on[0];
      if (!first) continue;
      const votes = item.found_on.reduce((n, f) => n + (f.votes || 0), 0);
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = first.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = item.name;
      const tag = document.createElement("div");
      tag.textContent = item.tagline || "";
      const meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent = t("liveOn", [String(item.found_on.length), String(votes)]);
      li.append(a, tag, meta);
      list.append(li);
    }
    $("status").textContent = res.items.length ? t("fromSites", [String(res.sites_searched)]) : t("noResults");
  } catch (err) {
    if (mine === seq) $("status").textContent = failText(err);
  }
}

$("q").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(loadLaunches, 300);
});
$("sort").addEventListener("change", loadLaunches);

initSubmit();
loadLaunches();
