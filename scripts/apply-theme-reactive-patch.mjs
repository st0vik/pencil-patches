#!/usr/bin/env node
import { main } from "./apply-patches.mjs";

main(["theme-reactive-default-theme", ...process.argv.slice(2)]);
