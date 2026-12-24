'use strict';

// Zapier's publishing validator compares each live task with the output field definitions:
// a key whose value is an object must be declared by its flattened children (`category__name`),
// never as a plain string field (validator: 'Field "category" has inconsistent types').
const test = require('node:test');
const assert = require('node:assert');
const App = require('../index');

const kinds = ['triggers', 'creates', 'searches'];

for (const kind of kinds) {
  for (const [key, def] of Object.entries(App[kind] || {})) {
    test(`${kind}.${key}: object-valued sample keys are not declared as plain output fields`, () => {
      const op = def.operation;
      const sample = op.sample || {};
      const declared = new Set((op.outputFields || []).map((f) => f.key));
      for (const [k, v] of Object.entries(sample)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          assert.ok(!declared.has(k), `${key}: "${k}" is an object in the sample but declared as a plain field`);
          for (const child of Object.keys(v)) {
            const flat = `${k}__${child}`;
            if (declared.has(flat)) continue;
            assert.fail(`${key}: object "${k}" needs flattened fields such as ${flat}`);
          }
        }
      }
    });
  }
}

test('new_site_launch: category is declared the way the live API sends it (an object)', () => {
  const op = App.triggers.new_site_launch.operation;
  assert.strictEqual(typeof op.sample.category, 'object');
  const keys = op.outputFields.map((f) => f.key);
  assert.ok(keys.includes('category__name'));
});
