#!/usr/bin/env node
// Fails when a TOTO draw is missing from history.json, so the scheduled job reports it. The scraper only reads the
// latest TOTO draw, so one missed by an outage is not picked up later and has to be added by hand.
const { findTotoGaps } = require('./scraper.js');
const gaps = findTotoGaps(require('./history.json').toto);
if (gaps.length) {
  console.log(`::error::TOTO history is missing draw(s) ${gaps.join(', ')}. Add them to lottery-scraper/history.json.`);
  process.exit(1);
}
console.log('TOTO draw numbers run without a gap.');
