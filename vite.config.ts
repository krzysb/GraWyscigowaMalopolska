import { defineConfig } from "vite";

// GitHub Pages (project site) serwuje pod /<nazwa-repo>/, wiec wszystkie
// odwolania do zasobow (JS/CSS) musza uwzgledniac ten prefiks - inaczej
// przegladarka szuka ich pod domena root i dostaje 404.
export default defineConfig({
  base: "/GraWyscigowaMalopolska/",
});
