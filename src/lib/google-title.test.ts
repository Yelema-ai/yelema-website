import { test } from "node:test";
import assert from "node:assert/strict";
import { googlePage, titleFromGoogleHtml } from "./google-title.ts";

test("l'adresse de la page Google, seulement pour un vrai document", () => {
  assert.equal(googlePage("slides", "1Abc_def-ghiJKLmnopQRstuvWXyz0123"), "https://docs.google.com/presentation/d/1Abc_def-ghiJKLmnopQRstuvWXyz0123/edit");
  assert.equal(googlePage("sheets", "1egqLWQjWAcaG7tG_CIG73OOQdA4viOPQDMpY4eoE1Z4"), "https://docs.google.com/spreadsheets/d/1egqLWQjWAcaG7tG_CIG73OOQdA4viOPQDMpY4eoE1Z4/edit");
  assert.equal(googlePage("pdf", "1egqLWQjWAcaG7tG_CIG73OOQdA4viOPQDMpY4eoE1Z4"), null);
  assert.equal(googlePage("docs", "../../etc"), null);
  assert.equal(googlePage("docs", "court"), null);
});

test("le nom du document dans la page servie par Google", () => {
  const page = '<html><head><title>Yelema MVP roadmap - Google Sheets</title><meta property="og:title" content="Yelema MVP roadmap"></head></html>';
  assert.equal(titleFromGoogleHtml(page), "Yelema MVP roadmap");
  assert.equal(titleFromGoogleHtml("<title>Bilan &amp; objectifs 2027 - Google Slides</title>"), "Bilan & objectifs 2027");
  assert.equal(titleFromGoogleHtml('<meta property="og:title" content="L&#39;offre d&#x27;Adjoua">'), "L'offre d'Adjoua");
});

test("pas de nom pour une page de connexion ou le format seul", () => {
  assert.equal(titleFromGoogleHtml("<title>Google Slides - Sign in</title>"), null);
  assert.equal(titleFromGoogleHtml("<title>Google Docs</title>"), null);
  assert.equal(titleFromGoogleHtml('<meta property="og:title" content="Google Sheets">'), null);
  assert.equal(titleFromGoogleHtml(""), null);
});
